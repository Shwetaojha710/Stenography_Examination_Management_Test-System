'use strict';

const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Batch extends Model {
    static associate(models) {
      Batch.belongsTo(models.Exam, {
        foreignKey: 'examId',
        as: 'exam'
      });
      Batch.belongsTo(models.Lab, {
        foreignKey: 'labId',
        as: 'lab'
      });
      Batch.hasMany(models.Candidate, {
        foreignKey: 'batchId',
        as: 'candidates'
      });
      Batch.hasMany(models.ExamSession, {
        foreignKey: 'batchId',
        as: 'sessions'
      });
    }
  }

  Batch.init(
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
      labId: {
        type: DataTypes.UUID,
        allowNull: true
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
      examDate: {
        type: DataTypes.DATEONLY,
        allowNull: true
      },
      scheduledStartAt: {
        type: DataTypes.DATE,
        allowNull: true
      },
      scheduledEndAt: {
        type: DataTypes.DATE,
        allowNull: true
      },
      maxCandidates: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 30
      },
      status: {
        type: DataTypes.ENUM('upcoming', 'in_progress', 'completed', 'cancelled', 'closed'),
        allowNull: false,
        defaultValue: 'upcoming'
      }
    },
    {
      sequelize,
      modelName: 'Batch',
      tableName: 'batches'
    }
  );

  return Batch;
};
