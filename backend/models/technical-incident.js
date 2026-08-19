'use strict';

const { Model } = require('sequelize');

const ISSUE_TYPES = [
  'KEYBOARD_FAILURE',
  'COMPUTER_FAILURE',
  'NETWORK_FAILURE',
  'POWER_FAILURE',
  'OTHER'
];

const INCIDENT_STATUSES = ['OPEN', 'RESOLVED', 'CLOSED'];

module.exports = (sequelize, DataTypes) => {
  class TechnicalIncident extends Model {
    static associate(models) {
      TechnicalIncident.belongsTo(models.Candidate, {
        foreignKey: 'candidateId',
        as: 'candidate'
      });
      TechnicalIncident.belongsTo(models.Exam, {
        foreignKey: 'examId',
        as: 'exam'
      });
      TechnicalIncident.belongsTo(models.ExamSession, {
        foreignKey: 'examSessionId',
        as: 'examSession'
      });
      TechnicalIncident.belongsTo(models.System, {
        foreignKey: 'currentSystemId',
        as: 'currentSystem'
      });
      TechnicalIncident.belongsTo(models.System, {
        foreignKey: 'newSystemId',
        as: 'newSystem'
      });
      TechnicalIncident.belongsTo(models.User, {
        foreignKey: 'staffUserId',
        as: 'staff'
      });
    }
  }

  TechnicalIncident.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true
      },
      candidateId: {
        type: DataTypes.UUID,
        allowNull: false
      },
      examId: {
        type: DataTypes.UUID,
        allowNull: true
      },
      examSessionId: {
        type: DataTypes.UUID,
        allowNull: true
      },
      currentSystemId: {
        type: DataTypes.UUID,
        allowNull: true
      },
      newSystemId: {
        type: DataTypes.UUID,
        allowNull: true
      },
      issueType: {
        type: DataTypes.STRING(40),
        allowNull: false
      },
      remarks: {
        type: DataTypes.TEXT,
        allowNull: true
      },
      status: {
        type: DataTypes.STRING(20),
        allowNull: false,
        defaultValue: 'OPEN'
      },
      reportedAt: {
        type: DataTypes.DATE,
        allowNull: false
      },
      restoredAt: {
        type: DataTypes.DATE,
        allowNull: true
      },
      staffUserId: {
        type: DataTypes.UUID,
        allowNull: true
      },
      snapshot: {
        type: DataTypes.JSONB,
        allowNull: true
      }
    },
    {
      sequelize,
      modelName: 'TechnicalIncident',
      tableName: 'technical_incidents'
    }
  );

  TechnicalIncident.ISSUE_TYPES = ISSUE_TYPES;
  TechnicalIncident.STATUSES = INCIDENT_STATUSES;
  return TechnicalIncident;
};
