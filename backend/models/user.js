'use strict';

const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class User extends Model {
    static associate(models) {
      User.belongsTo(models.Role, {
        foreignKey: 'roleId',
        as: 'role'
      });
      User.hasOne(models.Candidate, {
        foreignKey: 'userId',
        as: 'candidate'
      });
      User.hasMany(models.AuditLog, {
        foreignKey: 'userId',
        as: 'auditLogs'
      });
      User.hasMany(models.TechnicalIncident, {
        foreignKey: 'staffUserId',
        as: 'incidents'
      });
    }
  }

  User.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true
      },
      roleId: {
        type: DataTypes.UUID,
        allowNull: false
      },
      username: {
        type: DataTypes.STRING(80),
        allowNull: false,
        unique: true
      },
      email: {
        type: DataTypes.STRING(150),
        allowNull: false,
        unique: true,
        validate: {
          isEmail: true
        }
      },
      passwordHash: {
        type: DataTypes.STRING(255),
        allowNull: false
      },
      fullName: {
        type: DataTypes.STRING(150),
        allowNull: false
      },
      isActive: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true
      },
      lastLoginAt: {
        type: DataTypes.DATE,
        allowNull: true
      }
    },
    {
      sequelize,
      modelName: 'User',
      tableName: 'users',
      defaultScope: {
        attributes: { exclude: ['passwordHash'] }
      },
      scopes: {
        withSecrets: {
          attributes: { include: ['passwordHash'] }
        }
      }
    }
  );

  return User;
};
