'use strict';

const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Candidate extends Model {
    static associate(models) {
      Candidate.belongsTo(models.User, {
        foreignKey: 'userId',
        as: 'user'
      });
      Candidate.belongsTo(models.Batch, {
        foreignKey: 'batchId',
        as: 'batch'
      });
      Candidate.belongsTo(models.Lab, {
        foreignKey: 'labId',
        as: 'lab'
      });
      Candidate.hasMany(models.ExamSession, {
        foreignKey: 'candidateId',
        as: 'sessions'
      });
      Candidate.hasMany(models.Submission, {
        foreignKey: 'candidateId',
        as: 'submissions'
      });
      Candidate.hasMany(models.CandidateAcknowledgement, {
        foreignKey: 'candidateId',
        as: 'acknowledgements'
      });
      Candidate.hasMany(models.TechnicalIncident, {
        foreignKey: 'candidateId',
        as: 'incidents'
      });
      Candidate.hasMany(models.AuditLog, {
        foreignKey: 'candidateId',
        as: 'auditLogs'
      });
    }
  }

  Candidate.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true
      },
      userId: {
        type: DataTypes.UUID,
        allowNull: true,
        unique: true
      },
      batchId: {
        type: DataTypes.UUID,
        allowNull: true
      },
      labId: {
        type: DataTypes.UUID,
        allowNull: true
      },
      rollNumber: {
        type: DataTypes.STRING(50),
        allowNull: false,
        unique: true
      },
      registrationNumber: {
        type: DataTypes.STRING(50),
        allowNull: true,
        unique: true
      },
      fullName: {
        type: DataTypes.STRING(150),
        allowNull: false
      },
      fatherName: {
        type: DataTypes.STRING(150),
        allowNull: true
      },
      email: {
        type: DataTypes.STRING(150),
        allowNull: true
      },
      phone: {
        type: DataTypes.STRING(20),
        allowNull: true
      },
      dateOfBirth: {
        type: DataTypes.DATEONLY,
        allowNull: true
      },
      photoPath: {
        type: DataTypes.STRING(255),
        allowNull: true
      },
      language: {
        type: DataTypes.STRING(50),
        allowNull: true
      },
      typingFont: {
        type: DataTypes.STRING(80),
        allowNull: true
      },
      seatNumber: {
        type: DataTypes.STRING(20),
        allowNull: true
      },
      status: {
        type: DataTypes.ENUM('active', 'inactive'),
        allowNull: false,
        defaultValue: 'active'
      },
      passwordHash: {
        type: DataTypes.STRING(255),
        allowNull: true
      },
      pinHash: {
        type: DataTypes.STRING(255),
        allowNull: true
      },
      isActive: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true
      }
    },
    {
      sequelize,
      modelName: 'Candidate',
      tableName: 'candidates',
      defaultScope: {
        attributes: { exclude: ['passwordHash', 'pinHash'] }
      },
      scopes: {
        withSecrets: {
          attributes: { include: ['passwordHash', 'pinHash'] }
        }
      }
    }
  );

  return Candidate;
};
