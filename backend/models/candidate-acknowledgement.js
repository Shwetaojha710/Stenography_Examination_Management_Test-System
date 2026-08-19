'use strict';

const { Model } = require('sequelize');

const ACKNOWLEDGEMENT_TYPES = ['PROFILE', 'INSTRUCTIONS', 'KEYBOARD', 'DEMO_AUDIO', 'EXAM_PIN'];

module.exports = (sequelize, DataTypes) => {
  class CandidateAcknowledgement extends Model {
    static associate(models) {
      CandidateAcknowledgement.belongsTo(models.Candidate, {
        foreignKey: 'candidateId',
        as: 'candidate'
      });
      CandidateAcknowledgement.belongsTo(models.Exam, {
        foreignKey: 'examId',
        as: 'exam'
      });
    }
  }

  CandidateAcknowledgement.init(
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
      acknowledgementType: {
        type: DataTypes.STRING(30),
        allowNull: false,
        validate: {
          isIn: [ACKNOWLEDGEMENT_TYPES]
        }
      },
      confirmedAt: {
        type: DataTypes.DATE,
        allowNull: false
      }
    },
    {
      sequelize,
      modelName: 'CandidateAcknowledgement',
      tableName: 'candidate_acknowledgements',
      indexes: [
        {
          unique: true,
          fields: ['candidate_id', 'acknowledgement_type']
        }
      ]
    }
  );

  CandidateAcknowledgement.TYPES = ACKNOWLEDGEMENT_TYPES;
  return CandidateAcknowledgement;
};
