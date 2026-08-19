'use strict';

const { Model } = require('sequelize');

const EXAM_DEFAULTS = {
  language: 'English',
  typingFont: 'Times New Roman',
  dictationSpeedWpm: 80,
  dictationDurationMinutes: 5,
  transcriptionDurationMinutes: 40,
  reviewDurationMinutes: 2
};

module.exports = (sequelize, DataTypes) => {
  class Exam extends Model {
    static associate(models) {
      Exam.hasMany(models.Batch, {
        foreignKey: 'examId',
        as: 'batches'
      });
      Exam.hasMany(models.ExamSession, {
        foreignKey: 'examId',
        as: 'sessions'
      });
      Exam.hasMany(models.Submission, {
        foreignKey: 'examId',
        as: 'submissions'
      });
      Exam.hasMany(models.AudioFile, {
        foreignKey: 'examId',
        as: 'audioFiles'
      });
      Exam.hasMany(models.CandidateAcknowledgement, {
        foreignKey: 'examId',
        as: 'acknowledgements'
      });
    }
  }

  Exam.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true
      },
      title: {
        type: DataTypes.STRING(200),
        allowNull: false
      },
      code: {
        type: DataTypes.STRING(50),
        allowNull: false,
        unique: true
      },
      language: {
        type: DataTypes.STRING(50),
        allowNull: false,
        defaultValue: EXAM_DEFAULTS.language
      },
      typingFont: {
        type: DataTypes.STRING(80),
        allowNull: false,
        defaultValue: EXAM_DEFAULTS.typingFont
      },
      examDate: {
        type: DataTypes.DATEONLY,
        allowNull: true
      },
      dictationSpeedWpm: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: EXAM_DEFAULTS.dictationSpeedWpm
      },
      dictationDurationMinutes: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: EXAM_DEFAULTS.dictationDurationMinutes
      },
      transcriptionDurationMinutes: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: EXAM_DEFAULTS.transcriptionDurationMinutes
      },
      reviewDurationMinutes: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: EXAM_DEFAULTS.reviewDurationMinutes
      },
      status: {
        type: DataTypes.ENUM('draft', 'scheduled', 'active', 'completed', 'cancelled'),
        allowNull: false,
        defaultValue: 'draft'
      },
      isActive: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true
      },
      instructions: {
        type: DataTypes.TEXT,
        allowNull: true
      }
    },
    {
      sequelize,
      modelName: 'Exam',
      tableName: 'exams'
    }
  );

  Exam.DEFAULTS = EXAM_DEFAULTS;
  return Exam;
};
