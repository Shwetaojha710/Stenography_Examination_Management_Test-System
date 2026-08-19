'use strict';

const { Op } = require('sequelize');
const {
  Candidate,
  Batch,
  Lab,
  Exam,
  ExamSession,
  System,
  Submission,
  TechnicalIncident,
  User
} = require('../../models');
const { HttpError } = require('../errors');
const { recordAudit } = require('./audit.service');

const ISSUE_LABELS = {
  KEYBOARD_FAILURE: 'Keyboard failure',
  COMPUTER_FAILURE: 'Computer failure',
  NETWORK_FAILURE: 'Network failure',
  POWER_FAILURE: 'Power failure',
  OTHER: 'Other issue'
};

const REPORTS = [
  {
    id: 'candidates',
    label: 'Candidate report',
    description: 'Registered candidates with batch, lab, and seat assignment.',
    statusOptions: [
      { id: 'active', label: 'Active' },
      { id: 'inactive', label: 'Inactive' }
    ]
  },
  {
    id: 'attendance',
    label: 'Attendance report',
    description: 'Present and absent candidates for the examination.',
    statusOptions: [
      { id: 'PRESENT', label: 'Present' },
      { id: 'ABSENT', label: 'Absent' }
    ]
  },
  {
    id: 'batches',
    label: 'Batch report',
    description: 'Batch totals for registration, attendance, and submission.',
    statusOptions: [
      { id: 'upcoming', label: 'Upcoming' },
      { id: 'in_progress', label: 'In progress' },
      { id: 'completed', label: 'Completed' },
      { id: 'cancelled', label: 'Cancelled' },
      { id: 'closed', label: 'Closed' }
    ]
  },
  {
    id: 'labs',
    label: 'Lab report',
    description: 'Lab capacity, systems, candidates, and completion.',
    statusOptions: [
      { id: 'active', label: 'Active' },
      { id: 'inactive', label: 'Inactive' }
    ]
  },
  {
    id: 'submitted',
    label: 'Submitted candidates',
    description: 'Candidates who have submitted the examination.',
    statusOptions: []
  },
  {
    id: 'absent',
    label: 'Absent candidates',
    description: 'Registered candidates who did not start the examination.',
    statusOptions: []
  },
  {
    id: 'incidents',
    label: 'Technical incidents',
    description: 'Reported hardware, network, power, and other issues.',
    statusOptions: [
      { id: 'OPEN', label: 'Open' },
      { id: 'RESOLVED', label: 'Resolved' },
      { id: 'CLOSED', label: 'Closed' }
    ]
  },
  {
    id: 'completion',
    label: 'Exam completion report',
    description: 'Candidate completion status against authorized exam rules.',
    statusOptions: [
      { id: 'NOT_STARTED', label: 'Not started' },
      { id: 'IN_PROGRESS', label: 'In progress' },
      { id: 'SUBMITTED', label: 'Submitted' },
      { id: 'EXPIRED', label: 'Expired' },
      { id: 'CANCELLED', label: 'Cancelled' }
    ]
  }
];

const EXPORT_LIMIT = 10000;

function emptyToNull(value) {
  if (value === undefined || value === null) {
    return null;
  }
  const trimmed = String(value).trim();
  return trimmed === '' ? null : trimmed;
}

function reportMeta(type) {
  return REPORTS.find((item) => item.id === type) || null;
}

function parsePaging(query, { unlimited = false } = {}) {
  const page = Math.max(Number(query.page) || 1, 1);
  const requested = Number(query.pageSize) || 10;
  const pageSize = unlimited ? EXPORT_LIMIT : Math.min(Math.max(requested, 1), 100);
  return { page, pageSize };
}

function parseDateRange(query) {
  const fromDate = emptyToNull(query.dateFrom);
  const toDate = emptyToNull(query.dateTo);
  return {
    fromDate,
    toDate,
    from: fromDate ? new Date(`${fromDate}T00:00:00`) : null,
    to: toDate ? new Date(`${toDate}T23:59:59.999`) : null
  };
}

function dateOnly(value) {
  if (!value) {
    return '';
  }
  if (typeof value === 'string') {
    return value.slice(0, 10);
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return String(value).slice(0, 10);
  }
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatDateTime(value) {
  if (!value) {
    return '';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return String(value);
  }
  return date.toISOString();
}

function inDateRange(value, range) {
  if (!range.fromDate && !range.toDate) {
    return true;
  }
  if (!value) {
    return false;
  }
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.slice(0, 10)) && value.length <= 10) {
    const day = value.slice(0, 10);
    if (range.fromDate && day < range.fromDate) {
      return false;
    }
    if (range.toDate && day > range.toDate) {
      return false;
    }
    return true;
  }
  const time = new Date(value);
  if (Number.isNaN(time.getTime())) {
    return false;
  }
  if (range.from && time < range.from) {
    return false;
  }
  if (range.to && time > range.to) {
    return false;
  }
  return true;
}

function matchExamSession(sessions, examId) {
  const items = sessions || [];
  if (examId) {
    return items.find((item) => item.examId === examId) || items[0] || null;
  }
  return items[0] || null;
}

function isSubmitted(session) {
  return Boolean(
    session &&
      (session.submittedAt ||
        session.status === 'submitted' ||
        session.examStatus === 'SUBMITTED' ||
        session.currentPhase === 'preview')
  );
}

function isPresent(session) {
  return Boolean(
    session &&
      (isSubmitted(session) ||
        session.startedAt ||
        session.examStartTime ||
        session.dictationStartedAt ||
        session.currentPhase ||
        session.status === 'in_progress')
  );
}

function completionStatus(session) {
  if (session?.status === 'cancelled') {
    return 'CANCELLED';
  }
  if (session?.status === 'expired') {
    return 'EXPIRED';
  }
  if (isSubmitted(session)) {
    return 'SUBMITTED';
  }
  if (isPresent(session)) {
    return 'IN_PROGRESS';
  }
  return 'NOT_STARTED';
}

function attendanceLabel(session) {
  return isPresent(session) ? 'PRESENT' : 'ABSENT';
}

function completionLabel(status) {
  return (
    {
      NOT_STARTED: 'Not started',
      IN_PROGRESS: 'In progress',
      SUBMITTED: 'Submitted',
      EXPIRED: 'Expired',
      CANCELLED: 'Cancelled'
    }[status] || status
  );
}

function paginate(rows, page, pageSize) {
  const total = rows.length;
  const start = (page - 1) * pageSize;
  return {
    rows: rows.slice(start, start + pageSize),
    total,
    page,
    pageSize
  };
}

function csvEscape(value) {
  const text = value === undefined || value === null ? '' : String(value);
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

function xmlEscape(value) {
  return String(value === undefined || value === null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function toCsv(columns, rows) {
  const header = columns.map((column) => csvEscape(column.label)).join(',');
  const body = rows.map((row) => columns.map((column) => csvEscape(row[column.key])).join(','));
  return `\uFEFF${[header, ...body].join('\r\n')}`;
}

function toExcelXml(title, columns, rows) {
  const headerCells = columns
    .map((column) => `<Cell ss:StyleID="Header"><Data ss:Type="String">${xmlEscape(column.label)}</Data></Cell>`)
    .join('');
  const dataRows = rows
    .map((row) => {
      const cells = columns
        .map((column) => `<Cell><Data ss:Type="String">${xmlEscape(row[column.key])}</Data></Cell>`)
        .join('');
      return `<Row>${cells}</Row>`;
    })
    .join('');
  const sheetName = xmlEscape((title || 'Report').slice(0, 31));
  return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="Header"><Font ss:Bold="1"/></Style>
 </Styles>
 <Worksheet ss:Name="${sheetName}">
  <Table>
   <Row>${headerCells}</Row>
   ${dataRows}
  </Table>
 </Worksheet>
</Workbook>`;
}

async function getOptions() {
  const [batches, labs] = await Promise.all([
    Batch.findAll({
      attributes: ['id', 'name', 'code', 'labId', 'examDate'],
      order: [['name', 'ASC']]
    }),
    Lab.findAll({
      attributes: ['id', 'name', 'code'],
      order: [['name', 'ASC']]
    })
  ]);

  return {
    reports: REPORTS,
    batches: batches.map((batch) => ({
      id: batch.id,
      name: batch.name,
      code: batch.code,
      labId: batch.labId,
      examDate: batch.examDate
    })),
    labs: labs.map((lab) => ({
      id: lab.id,
      name: lab.name,
      code: lab.code
    }))
  };
}

function candidateWhere(filters) {
  const where = {};
  if (filters.batchId) {
    where.batchId = filters.batchId;
  }
  if (filters.labId) {
    where.labId = filters.labId;
  }
  if (filters.search) {
    where[Op.or] = [
      { rollNumber: { [Op.iLike]: `%${filters.search}%` } },
      { registrationNumber: { [Op.iLike]: `%${filters.search}%` } },
      { fullName: { [Op.iLike]: `%${filters.search}%` } }
    ];
  }
  return where;
}

async function loadCandidates(filters) {
  return Candidate.findAll({
    where: candidateWhere(filters),
    include: [
      {
        model: Batch,
        as: 'batch',
        include: [
          { model: Exam, as: 'exam', attributes: ['id', 'title', 'code'] },
          { model: Lab, as: 'lab', attributes: ['id', 'name', 'code'] }
        ]
      },
      { model: Lab, as: 'lab', attributes: ['id', 'name', 'code'] },
      {
        model: ExamSession,
        as: 'sessions',
        include: [
          { model: Exam, as: 'exam', attributes: ['id', 'title', 'code'] },
          { model: System, as: 'system', attributes: ['id', 'name', 'systemCode', 'seatNumber'] },
          { model: Submission, as: 'submission', attributes: ['id', 'wordCount', 'isFinal'] }
        ]
      }
    ],
    order: [
      ['rollNumber', 'ASC'],
      ['fullName', 'ASC']
    ]
  });
}

function sessionFor(candidate) {
  return matchExamSession(candidate.sessions, candidate.batch?.examId || candidate.batch?.exam?.id);
}

function matchesCandidateDate(candidate, session, range, mode) {
  if (!range.fromDate && !range.toDate) {
    return true;
  }
  if (mode === 'submitted') {
    return inDateRange(session?.submittedAt, range);
  }
  if (mode === 'attendance') {
    return inDateRange(candidate.batch?.examDate, range) || inDateRange(session?.startedAt || session?.examStartTime, range);
  }
  if (mode === 'created') {
    return inDateRange(candidate.createdAt, range) || inDateRange(candidate.batch?.examDate, range);
  }
  return inDateRange(candidate.batch?.examDate, range) || inDateRange(candidate.createdAt, range);
}

async function buildCandidateRows(filters, { dateMode = 'created', requireSubmitted = false, requireAbsent = false } = {}) {
  const candidates = await loadCandidates(filters);
  const range = parseDateRange(filters);
  const status = emptyToNull(filters.status);

  return candidates
    .map((candidate) => {
      const session = sessionFor(candidate);
      const completion = completionStatus(session);
      const attendance = attendanceLabel(session);
      return {
        candidate,
        session,
        completion,
        attendance
      };
    })
    .filter((item) => matchesCandidateDate(item.candidate, item.session, range, dateMode))
    .filter((item) => {
      if (requireSubmitted) {
        return item.completion === 'SUBMITTED';
      }
      if (requireAbsent) {
        return item.attendance === 'ABSENT';
      }
      return true;
    })
    .filter((item) => {
      if (!status) {
        return true;
      }
      if (status === 'active' || status === 'inactive') {
        return item.candidate.status === status;
      }
      if (status === 'PRESENT' || status === 'ABSENT') {
        return item.attendance === status;
      }
      return item.completion === status;
    });
}

function candidateColumns() {
  return [
    { key: 'rollNumber', label: 'Roll number' },
    { key: 'fullName', label: 'Candidate' },
    { key: 'registrationNumber', label: 'Registration number' },
    { key: 'batch', label: 'Batch' },
    { key: 'lab', label: 'Lab' },
    { key: 'seatNumber', label: 'Seat' },
    { key: 'language', label: 'Language' },
    { key: 'status', label: 'Status' }
  ];
}

function mapCandidateRow(item) {
  const candidate = item.candidate;
  return {
    rollNumber: candidate.rollNumber,
    fullName: candidate.fullName,
    registrationNumber: candidate.registrationNumber || '',
    batch: candidate.batch ? `${candidate.batch.name} (${candidate.batch.code})` : '',
    lab: candidate.lab ? `${candidate.lab.name} (${candidate.lab.code})` : '',
    seatNumber: candidate.seatNumber || '',
    language: candidate.language || '',
    status: candidate.status === 'inactive' ? 'Inactive' : 'Active'
  };
}

function mapAttendanceRow(item) {
  const candidate = item.candidate;
  const session = item.session;
  return {
    rollNumber: candidate.rollNumber,
    fullName: candidate.fullName,
    batch: candidate.batch ? `${candidate.batch.name} (${candidate.batch.code})` : '',
    lab: candidate.lab ? `${candidate.lab.name} (${candidate.lab.code})` : '',
    seatNumber: candidate.seatNumber || '',
    attendance: item.attendance,
    examDate: dateOnly(candidate.batch?.examDate),
    startedAt: formatDateTime(session?.startedAt || session?.examStartTime),
    sessionStatus: completionLabel(item.completion)
  };
}

function mapSubmittedRow(item) {
  const candidate = item.candidate;
  const session = item.session;
  return {
    rollNumber: candidate.rollNumber,
    fullName: candidate.fullName,
    batch: candidate.batch ? `${candidate.batch.name} (${candidate.batch.code})` : '',
    lab: candidate.lab ? `${candidate.lab.name} (${candidate.lab.code})` : '',
    exam: session?.exam?.title || candidate.batch?.exam?.title || '',
    submittedAt: formatDateTime(session?.submittedAt),
    wordCount: session?.submission?.wordCount ?? '',
    examStatus: 'Submitted'
  };
}

function mapAbsentRow(item) {
  const candidate = item.candidate;
  return {
    rollNumber: candidate.rollNumber,
    fullName: candidate.fullName,
    registrationNumber: candidate.registrationNumber || '',
    batch: candidate.batch ? `${candidate.batch.name} (${candidate.batch.code})` : '',
    lab: candidate.lab ? `${candidate.lab.name} (${candidate.lab.code})` : '',
    seatNumber: candidate.seatNumber || '',
    examDate: dateOnly(candidate.batch?.examDate),
    attendance: 'ABSENT'
  };
}

function mapCompletionRow(item) {
  const candidate = item.candidate;
  const session = item.session;
  return {
    rollNumber: candidate.rollNumber,
    fullName: candidate.fullName,
    batch: candidate.batch ? `${candidate.batch.name} (${candidate.batch.code})` : '',
    lab: candidate.lab ? `${candidate.lab.name} (${candidate.lab.code})` : '',
    exam: session?.exam?.title || candidate.batch?.exam?.title || '',
    completionStatus: item.completion,
    completion: completionLabel(item.completion),
    startedAt: formatDateTime(session?.startedAt || session?.examStartTime),
    submittedAt: formatDateTime(session?.submittedAt),
    system: session?.system?.systemCode || ''
  };
}

async function buildCandidatesReport(filters) {
  const items = await buildCandidateRows(filters, { dateMode: 'created' });
  const rows = items.map(mapCandidateRow);
  return {
    columns: candidateColumns(),
    rows,
    summary: [{ label: 'Candidates', value: rows.length }]
  };
}

async function buildAttendanceReport(filters) {
  const items = await buildCandidateRows(filters, { dateMode: 'attendance' });
  const rows = items.map(mapAttendanceRow);
  const present = rows.filter((row) => row.attendance === 'PRESENT').length;
  return {
    columns: [
      { key: 'rollNumber', label: 'Roll number' },
      { key: 'fullName', label: 'Candidate' },
      { key: 'batch', label: 'Batch' },
      { key: 'lab', label: 'Lab' },
      { key: 'seatNumber', label: 'Seat' },
      { key: 'attendance', label: 'Attendance' },
      { key: 'examDate', label: 'Exam date' },
      { key: 'startedAt', label: 'Started at' },
      { key: 'sessionStatus', label: 'Exam status' }
    ],
    rows,
    summary: [
      { label: 'Candidates', value: rows.length },
      { label: 'Present', value: present },
      { label: 'Absent', value: rows.length - present }
    ]
  };
}

async function buildSubmittedReport(filters) {
  const items = await buildCandidateRows(filters, { dateMode: 'submitted', requireSubmitted: true });
  const rows = items.map(mapSubmittedRow);
  return {
    columns: [
      { key: 'rollNumber', label: 'Roll number' },
      { key: 'fullName', label: 'Candidate' },
      { key: 'batch', label: 'Batch' },
      { key: 'lab', label: 'Lab' },
      { key: 'exam', label: 'Exam' },
      { key: 'submittedAt', label: 'Submitted at' },
      { key: 'wordCount', label: 'Word count' },
      { key: 'examStatus', label: 'Status' }
    ],
    rows,
    summary: [{ label: 'Submitted', value: rows.length }]
  };
}

async function buildAbsentReport(filters) {
  const items = await buildCandidateRows(filters, { dateMode: 'attendance', requireAbsent: true });
  const rows = items.map(mapAbsentRow);
  return {
    columns: [
      { key: 'rollNumber', label: 'Roll number' },
      { key: 'fullName', label: 'Candidate' },
      { key: 'registrationNumber', label: 'Registration number' },
      { key: 'batch', label: 'Batch' },
      { key: 'lab', label: 'Lab' },
      { key: 'seatNumber', label: 'Seat' },
      { key: 'examDate', label: 'Exam date' },
      { key: 'attendance', label: 'Attendance' }
    ],
    rows,
    summary: [{ label: 'Absent', value: rows.length }]
  };
}

async function buildCompletionReport(filters) {
  const items = await buildCandidateRows(filters, { dateMode: 'attendance' });
  const rows = items.map(mapCompletionRow);
  const counts = rows.reduce((acc, row) => {
    acc[row.completionStatus] = (acc[row.completionStatus] || 0) + 1;
    return acc;
  }, {});
  return {
    columns: [
      { key: 'rollNumber', label: 'Roll number' },
      { key: 'fullName', label: 'Candidate' },
      { key: 'batch', label: 'Batch' },
      { key: 'lab', label: 'Lab' },
      { key: 'exam', label: 'Exam' },
      { key: 'completion', label: 'Completion' },
      { key: 'startedAt', label: 'Started at' },
      { key: 'submittedAt', label: 'Submitted at' },
      { key: 'system', label: 'System' }
    ],
    rows,
    summary: [
      { label: 'Candidates', value: rows.length },
      { label: 'Not started', value: counts.NOT_STARTED || 0 },
      { label: 'In progress', value: counts.IN_PROGRESS || 0 },
      { label: 'Submitted', value: counts.SUBMITTED || 0 }
    ]
  };
}

async function buildBatchReport(filters) {
  const range = parseDateRange(filters);
  const search = emptyToNull(filters.search);
  const status = emptyToNull(filters.status);
  const where = {};
  if (filters.batchId) {
    where.id = filters.batchId;
  }
  if (filters.labId) {
    where.labId = filters.labId;
  }
  if (status) {
    where.status = status;
  }
  if (search) {
    where[Op.or] = [
      { name: { [Op.iLike]: `%${search}%` } },
      { code: { [Op.iLike]: `%${search}%` } }
    ];
  }

  const batches = await Batch.findAll({
    where,
    include: [
      { model: Exam, as: 'exam', attributes: ['id', 'title', 'code'] },
      { model: Lab, as: 'lab', attributes: ['id', 'name', 'code'] },
      {
        model: Candidate,
        as: 'candidates',
        include: [{ model: ExamSession, as: 'sessions' }]
      }
    ],
    order: [
      ['examDate', 'DESC'],
      ['name', 'ASC']
    ]
  });

  const rows = batches
    .filter((batch) => inDateRange(batch.examDate, range) || (!range.fromDate && !range.toDate))
    .map((batch) => {
      const candidates = batch.candidates || [];
      let present = 0;
      let submitted = 0;
      candidates.forEach((candidate) => {
        const session = matchExamSession(candidate.sessions, batch.examId);
        if (isPresent(session)) {
          present += 1;
        }
        if (isSubmitted(session)) {
          submitted += 1;
        }
      });
      return {
        name: batch.name,
        code: batch.code,
        exam: batch.exam ? `${batch.exam.title} (${batch.exam.code})` : '',
        lab: batch.lab ? `${batch.lab.name} (${batch.lab.code})` : '',
        examDate: dateOnly(batch.examDate),
        status: batch.status,
        registered: candidates.length,
        present,
        absent: candidates.length - present,
        submitted
      };
    });

  return {
    columns: [
      { key: 'name', label: 'Batch' },
      { key: 'code', label: 'Code' },
      { key: 'exam', label: 'Exam' },
      { key: 'lab', label: 'Lab' },
      { key: 'examDate', label: 'Exam date' },
      { key: 'status', label: 'Status' },
      { key: 'registered', label: 'Registered' },
      { key: 'present', label: 'Present' },
      { key: 'absent', label: 'Absent' },
      { key: 'submitted', label: 'Submitted' }
    ],
    rows,
    summary: [
      { label: 'Batches', value: rows.length },
      { label: 'Registered', value: rows.reduce((sum, row) => sum + Number(row.registered || 0), 0) },
      { label: 'Submitted', value: rows.reduce((sum, row) => sum + Number(row.submitted || 0), 0) }
    ]
  };
}

async function buildLabReport(filters) {
  const range = parseDateRange(filters);
  const search = emptyToNull(filters.search);
  const status = emptyToNull(filters.status);
  const where = {};
  if (filters.labId) {
    where.id = filters.labId;
  }
  if (status === 'active') {
    where.isActive = true;
  }
  if (status === 'inactive') {
    where.isActive = false;
  }
  if (search) {
    where[Op.or] = [
      { name: { [Op.iLike]: `%${search}%` } },
      { code: { [Op.iLike]: `%${search}%` } },
      { location: { [Op.iLike]: `%${search}%` } }
    ];
  }

  const labs = await Lab.findAll({
    where,
    include: [
      { model: System, as: 'systems' },
      { model: Batch, as: 'batches', attributes: ['id', 'examDate', 'labId'] },
      {
        model: Candidate,
        as: 'candidates',
        include: [{ model: Batch, as: 'batch' }, { model: ExamSession, as: 'sessions' }]
      }
    ],
    order: [['name', 'ASC']]
  });

  const incidentWhere = {};
  if (range.from || range.to) {
    incidentWhere.reportedAt = {};
    if (range.from) {
      incidentWhere.reportedAt[Op.gte] = range.from;
    }
    if (range.to) {
      incidentWhere.reportedAt[Op.lte] = range.to;
    }
  }
  const incidents = await TechnicalIncident.findAll({
    where: incidentWhere,
    include: [{ model: Candidate, as: 'candidate', attributes: ['id', 'labId'] }]
  });
  const incidentsByLab = incidents.reduce((acc, incident) => {
    const labId = incident.candidate?.labId;
    if (!labId) {
      return acc;
    }
    acc[labId] = (acc[labId] || 0) + 1;
    return acc;
  }, {});

  const rows = labs
    .map((lab) => {
      const candidates = (lab.candidates || []).filter((candidate) => {
        if (filters.batchId && candidate.batchId !== filters.batchId) {
          return false;
        }
        return inDateRange(candidate.batch?.examDate, range) || (!range.fromDate && !range.toDate);
      });
      let present = 0;
      let submitted = 0;
      candidates.forEach((candidate) => {
        const session = matchExamSession(candidate.sessions, candidate.batch?.examId);
        if (isPresent(session)) {
          present += 1;
        }
        if (isSubmitted(session)) {
          submitted += 1;
        }
      });
      const systems = lab.systems || [];
      return {
        name: lab.name,
        code: lab.code,
        location: lab.location || '',
        capacity: lab.capacity,
        status: lab.isActive ? 'Active' : 'Inactive',
        systems: systems.length,
        allocated: systems.filter((system) => system.status === 'ALLOCATED' || system.status === 'RUNNING').length,
        candidates: candidates.length,
        present,
        submitted,
        incidents: incidentsByLab[lab.id] || 0
      };
    })
    .filter((row) => !filters.batchId || row.candidates > 0);

  return {
    columns: [
      { key: 'name', label: 'Lab' },
      { key: 'code', label: 'Code' },
      { key: 'location', label: 'Location' },
      { key: 'capacity', label: 'Capacity' },
      { key: 'status', label: 'Status' },
      { key: 'systems', label: 'Systems' },
      { key: 'allocated', label: 'Allocated' },
      { key: 'candidates', label: 'Candidates' },
      { key: 'present', label: 'Present' },
      { key: 'submitted', label: 'Submitted' },
      { key: 'incidents', label: 'Incidents' }
    ],
    rows,
    summary: [
      { label: 'Labs', value: rows.length },
      { label: 'Candidates', value: rows.reduce((sum, row) => sum + Number(row.candidates || 0), 0) },
      { label: 'Incidents', value: rows.reduce((sum, row) => sum + Number(row.incidents || 0), 0) }
    ]
  };
}

async function buildIncidentReport(filters) {
  const range = parseDateRange(filters);
  const search = emptyToNull(filters.search);
  const status = emptyToNull(filters.status);
  const where = {};
  if (status) {
    where.status = status.toUpperCase();
  }
  if (range.from || range.to) {
    where.reportedAt = {};
    if (range.from) {
      where.reportedAt[Op.gte] = range.from;
    }
    if (range.to) {
      where.reportedAt[Op.lte] = range.to;
    }
  }

  const candidateWhere = {};
  if (filters.batchId) {
    candidateWhere.batchId = filters.batchId;
  }
  if (filters.labId) {
    candidateWhere.labId = filters.labId;
  }
  if (search) {
    candidateWhere[Op.or] = [
      { rollNumber: { [Op.iLike]: `%${search}%` } },
      { fullName: { [Op.iLike]: `%${search}%` } }
    ];
  }

  const include = [
    {
      model: Candidate,
      as: 'candidate',
      attributes: ['id', 'rollNumber', 'fullName', 'batchId', 'labId'],
      required: Boolean(filters.batchId || filters.labId || search),
      where: Object.keys(candidateWhere).length ? candidateWhere : undefined,
      include: [
        { model: Batch, as: 'batch', attributes: ['id', 'name', 'code'] },
        { model: Lab, as: 'lab', attributes: ['id', 'name', 'code'] }
      ]
    },
    { model: System, as: 'currentSystem', attributes: ['id', 'systemCode', 'name'] },
    { model: System, as: 'newSystem', attributes: ['id', 'systemCode', 'name'] },
    { model: User, as: 'staff', attributes: ['id', 'fullName', 'email'] }
  ];

  const incidents = await TechnicalIncident.findAll({
    where,
    include,
    order: [['reportedAt', 'DESC']]
  });

  const rows = incidents.map((incident) => ({
    reportedAt: formatDateTime(incident.reportedAt),
    rollNumber: incident.candidate?.rollNumber || '',
    candidate: incident.candidate?.fullName || '',
    batch: incident.candidate?.batch ? `${incident.candidate.batch.name} (${incident.candidate.batch.code})` : '',
    lab: incident.candidate?.lab ? `${incident.candidate.lab.name} (${incident.candidate.lab.code})` : '',
    issue: ISSUE_LABELS[incident.issueType] || incident.issueType,
    currentSystem: incident.currentSystem?.systemCode || '',
    newSystem: incident.newSystem?.systemCode || '',
    staff: incident.staff?.fullName || '',
    status: incident.status,
    remarks: incident.remarks || ''
  }));

  return {
    columns: [
      { key: 'reportedAt', label: 'Time' },
      { key: 'rollNumber', label: 'Roll number' },
      { key: 'candidate', label: 'Candidate' },
      { key: 'batch', label: 'Batch' },
      { key: 'lab', label: 'Lab' },
      { key: 'issue', label: 'Issue' },
      { key: 'currentSystem', label: 'Current system' },
      { key: 'newSystem', label: 'New system' },
      { key: 'staff', label: 'Staff member' },
      { key: 'status', label: 'Status' },
      { key: 'remarks', label: 'Remarks' }
    ],
    rows,
    summary: [{ label: 'Incidents', value: rows.length }]
  };
}

async function buildReportData(type, query) {
  const meta = reportMeta(type);
  if (!meta) {
    throw new HttpError(404, 'Report type was not found');
  }

  const filters = {
    search: emptyToNull(query.search),
    status: emptyToNull(query.status),
    batchId: emptyToNull(query.batchId),
    labId: emptyToNull(query.labId),
    dateFrom: emptyToNull(query.dateFrom),
    dateTo: emptyToNull(query.dateTo)
  };

  const builders = {
    candidates: buildCandidatesReport,
    attendance: buildAttendanceReport,
    batches: buildBatchReport,
    labs: buildLabReport,
    submitted: buildSubmittedReport,
    absent: buildAbsentReport,
    incidents: buildIncidentReport,
    completion: buildCompletionReport
  };

  const result = await builders[type](filters);
  return { meta, ...result };
}

async function listReport(type, query) {
  const { page, pageSize } = parsePaging(query);
  const { meta, columns, rows, summary } = await buildReportData(type, query);
  const paged = paginate(rows, page, pageSize);
  return {
    type: meta.id,
    title: meta.label,
    description: meta.description,
    columns,
    data: paged.rows,
    summary,
    total: paged.total,
    page: paged.page,
    pageSize: paged.pageSize
  };
}

function exportFilename(type, format) {
  const stamp = dateOnly(new Date()).replace(/-/g, '');
  const ext = format === 'excel' ? 'xls' : 'csv';
  return `${type}-report-${stamp}.${ext}`;
}

async function exportReport(type, query, actor, requestMeta = {}) {
  const format = String(emptyToNull(query.format) || 'csv').toLowerCase();
  if (format !== 'csv' && format !== 'excel') {
    throw new HttpError(400, 'Export format must be csv or excel');
  }

  const { meta, columns, rows } = await buildReportData(type, query);
  const filename = exportFilename(type, format);
  const body = format === 'excel' ? toExcelXml(meta.label, columns, rows) : toCsv(columns, rows);

  await recordAudit({
    actor,
    action: 'report.export',
    entityType: 'Report',
    details: {
      type,
      format,
      filename,
      rowCount: rows.length,
      filters: {
        search: emptyToNull(query.search),
        status: emptyToNull(query.status),
        batchId: emptyToNull(query.batchId),
        labId: emptyToNull(query.labId),
        dateFrom: emptyToNull(query.dateFrom),
        dateTo: emptyToNull(query.dateTo)
      }
    },
    ip: requestMeta.ip || null,
    userAgent: requestMeta.userAgent || null
  });

  return {
    filename,
    contentType:
      format === 'excel'
        ? 'application/vnd.ms-excel; charset=utf-8'
        : 'text/csv; charset=utf-8',
    body
  };
}

module.exports = {
  REPORTS,
  getOptions,
  listReport,
  exportReport
};
