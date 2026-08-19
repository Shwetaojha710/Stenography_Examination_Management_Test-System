'use strict';

const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Submission extends Model {
    static associate(models) {
      Submission.belongsTo(models.ExamSession, {
        foreignKey: 'examSessionId',
        as: 'examSession'
      });
      Submission.belongsTo(models.Candidate, {
        foreignKey: 'candidateId',
        as: 'candidate'
      });
      Submission.belongsTo(models.Exam, {
        foreignKey: 'examId',
        as: 'exam'
      });
    }
  }

  Submission.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true
      },
      examSessionId: {
        type: DataTypes.UUID,
        allowNull: false,
        unique: true
      },
      candidateId: {
        type: DataTypes.UUID,
        allowNull: false
      },
      examId: {
        type: DataTypes.UUID,
        allowNull: false
      },
      content: {
        type: DataTypes.TEXT,
        allowNull: true
      },
      wordCount: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0
      },
      submittedAt: {
        type: DataTypes.DATE,
        allowNull: true
      },
      submissionType: {
        type: DataTypes.STRING(30),
        allowNull: true
      },
      isFinal: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false
      }
    },
    {
      sequelize,
      modelName: 'Submission',
      tableName: 'submissions'
    }
  );

  return Submission;
};
