const Settings = require('../models/Settings');

async function getSettings() {
  let settings = await Settings.findOne({ key: 'global' });
  if (!settings) {
    settings = await Settings.create({ key: 'global' });
  }
  return settings;
}

async function updateSettings(updates) {
  const current = await getSettings();

  if (updates.scoringWeights) {
    current.scoringWeights = { ...current.scoringWeights.toObject(), ...updates.scoringWeights };
  }
  if (updates.temperatureThresholds) {
    current.temperatureThresholds = {
      ...current.temperatureThresholds.toObject(),
      ...updates.temperatureThresholds,
    };
  }
  if (updates.discountPolicy) {
    current.discountPolicy = { ...current.discountPolicy.toObject(), ...updates.discountPolicy };
  }
  if (updates.aiConfig) {
    current.aiConfig = { ...current.aiConfig.toObject(), ...updates.aiConfig };
  }
  if (updates.followupConfig) {
    current.followupConfig = { ...current.followupConfig.toObject(), ...updates.followupConfig };
  }

  await current.save();
  return current;
}

module.exports = { getSettings, updateSettings };
