'use strict';

const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Lab extends Model {
    static associate(models) {
      Lab.hasMany(models.Batch, {
        foreignKey: 'labId',
        as: 'batches'
      });
      Lab.hasMany(models.System, {
        foreignKey: 'labId',
        as: 'systems'
      });
      Lab.hasMany(models.Candidate, {
        foreignKey: 'labId',
        as: 'candidates'
      });
    }
  }

  Lab.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true
      },
      name: {
        type: DataTypes.STRING(120),
        allowNull: false
      },
      code: {
        type: DataTypes.STRING(50),
        allowNull: false,
        unique: true
      },
      location: {
        type: DataTypes.STRING(200),
        allowNull: true
      },
      capacity: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 20
      },
      isActive: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true
      }
    },
    {
      sequelize,
      modelName: 'Lab',
      tableName: 'labs'
    }
  );

  return Lab;
};
