const tf = require("@tensorflow/tfjs");
const { calculateFrictionScore, normalize } = require("./friction");

const model = tf.sequential({
  layers: [
    tf.layers.dense({
      inputShape: [3],
      units: 1,
      activation: "sigmoid",
      name: "abandon_probability",
    }),
  ],
});
model.layers[0].setWeights([
  tf.tensor2d([[1.4], [0.4], [2.2]]),
  tf.tensor1d([-1.2]),
]);

const predictAbandonment = async (sessions) => {
  const features = sessions.map((session) => {
    const values = normalize(session);
    return [values.inactivity, values.scrolls, values.rageClicks];
  });
  if (features.length === 0) return [];

  const input = tf.tensor2d(features);
  try {
    const output = model.predict(input);
    try {
      return (await output.data()).map((probability) =>
        Number(probability.toFixed(4)),
      );
    } finally {
      output.dispose();
    }
  } finally {
    input.dispose();
  }
};

const scoreSessions = async (sessions) => {
  const probabilities = await predictAbandonment(sessions);
  return sessions.map((session, index) => ({
    session_uuid: session.session_uuid,
    friction_score: calculateFrictionScore(session),
    p_abandon: probabilities[index],
  }));
};

module.exports = { calculateFrictionScore, scoreSessions };
