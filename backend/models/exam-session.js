'use strict';

const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class ExamSession extends Model {
    static associate(models) {
      ExamSession.belongsTo(models.Exam, {
        foreignKey: 'examId',
        as: 'exam'
      });
      ExamSession.belongsTo(models.Batch, {
        foreignKey: 'batchId',
        as: 'batch'
      });
      ExamSession.belongsTo(models.Candidate, {
        foreignKey: 'candidateId',
        as: 'candidate'
      });
      ExamSession.belongsTo(models.System, {
        foreignKey: 'systemId',
        as: 'system'
      });
      ExamSession.hasOne(models.Submission, {
        foreignKey: 'examSessionId',
        as: 'submission'
      });
      ExamSession.hasMany(models.TechnicalIncident, {
        foreignKey: 'examSessionId',
        as: 'incidents'
      });
    }
  }

  ExamSession.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true
      },
      examId: {
        type: DataTypes.UUID,
        allowNull: false
      },
      batchId: {
        type: DataTypes.UUID,
        allowNull: false
      },
      candidateId: {
        type: DataTypes.UUID,
        allowNull: false
      },
      systemId: {
        type: DataTypes.UUID,
        allowNull: true
      },
      examPin: {
        type: DataTypes.STRING(20),
        allowNull: true
      },
      examStartTime: {
        type: DataTypes.DATE,
        allowNull: true
      },
      examEndTime: {
        type: DataTypes.DATE,
        allowNull: true
      },
      examStatus: {
        type: DataTypes.STRING(30),
        allowNull: true
      },
      technicalHold: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false
      },
      status: {
        type: DataTypes.ENUM('pending', 'in_progress', 'submitted', 'expired', 'cancelled'),
        allowNull: false,
        defaultValue: 'pending'
      },
      currentPhase: {
        type: DataTypes.STRING(30),
        allowNull: true
      },
      dictationStartedAt: {
        type: DataTypes.DATE,
        allowNull: true
      },
      dictationEndedAt: {
        type: DataTypes.DATE,
        allowNull: true
      },
      transcriptionStartedAt: {
        type: DataTypes.DATE,
        allowNull: true
      },
      transcriptionEndedAt: {
        type: DataTypes.DATE,
        allowNull: true
      },
      reviewStartedAt: {
        type: DataTypes.DATE,
        allowNull: true
      },
      reviewEndTime: {
        type: DataTypes.DATE,
        allowNull: true
      },
      reviewEndedAt: {
        type: DataTypes.DATE,
        allowNull: true
      },
      startedAt: {
        type: DataTypes.DATE,
        allowNull: true
      },
      submittedAt: {
        type: DataTypes.DATE,
        allowNull: true
      }
    },
    {
      sequelize,
      modelName: 'ExamSession',
      tableName: 'exam_sessions',
      indexes: [
        {
          unique: true,
          fields: ['exam_id', 'candidate_id']
        }
      ]
    }
  );

  return ExamSession;
};
