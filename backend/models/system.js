'use strict';

const { Model } = require('sequelize');

const SYSTEM_STATUSES = ['AVAILABLE', 'ALLOCATED', 'RUNNING', 'FAILED', 'MAINTENANCE'];

module.exports = (sequelize, DataTypes) => {
  class System extends Model {
    static associate(models) {
      System.belongsTo(models.Lab, {
        foreignKey: 'labId',
        as: 'lab'
      });
      System.hasMany(models.ExamSession, {
        foreignKey: 'systemId',
        as: 'sessions'
      });
      System.hasMany(models.AuditLog, {
        foreignKey: 'systemId',
        as: 'auditLogs'
      });
    }
  }

  System.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true
      },
      labId: {
        type: DataTypes.UUID,
        allowNull: false
      },
      name: {
        type: DataTypes.STRING(120),
        allowNull: false
      },
      systemCode: {
        type: DataTypes.STRING(50),
        allowNull: false
      },
      seatNumber: {
        type: DataTypes.STRING(20),
        allowNull: true
      },
      ipAddress: {
        type: DataTypes.STRING(45),
        allowNull: true
      },
      macAddress: {
        type: DataTypes.STRING(32),
        allowNull: true
      },
      status: {
        type: DataTypes.STRING(20),
        allowNull: false,
        defaultValue: 'AVAILABLE',
        validate: {
          isIn: [SYSTEM_STATUSES]
        }
      }
    },
    {
      sequelize,
      modelName: 'System',
      tableName: 'systems',
      indexes: [
        {
          unique: true,
          fields: ['lab_id', 'system_code']
        }
      ]
    }
  );

  System.STATUSES = SYSTEM_STATUSES;
  return System;
};
