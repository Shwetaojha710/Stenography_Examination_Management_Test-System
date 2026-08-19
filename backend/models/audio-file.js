'use strict';

const { Model } = require('sequelize');

const AUDIO_TYPES = ['DEMO', 'ACTUAL'];

module.exports = (sequelize, DataTypes) => {
  class AudioFile extends Model {
    static associate(models) {
      AudioFile.belongsTo(models.Exam, {
        foreignKey: 'examId',
        as: 'exam'
      });
    }
  }

  AudioFile.init(
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true
      },
      examId: {
        type: DataTypes.UUID,
        allowNull: true
      },
      audioType: {
        type: DataTypes.STRING(20),
        allowNull: false,
        validate: {
          isIn: [AUDIO_TYPES]
        }
      },
      originalFilename: {
        type: DataTypes.STRING(255),
        allowNull: false
      },
      storedFilename: {
        type: DataTypes.STRING(255),
        allowNull: false
      },
      filePath: {
        type: DataTypes.STRING(500),
        allowNull: false
      },
      mimeType: {
        type: DataTypes.STRING(100),
        allowNull: false
      },
      fileSizeBytes: {
        type: DataTypes.INTEGER,
        allowNull: false
      }
    },
    {
      sequelize,
      modelName: 'AudioFile',
      tableName: 'audio_files'
    }
  );

  AudioFile.TYPES = AUDIO_TYPES;
  return AudioFile;
};
