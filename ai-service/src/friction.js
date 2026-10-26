const frictionWeights = {
  inactivity: 0.35,
  scrolls: 0.2,
  rageClicks: 0.45,
};

const normalize = (session) => ({
  inactivity: Math.min(Math.max(session.inactivity_ms, 0) / 600000, 1),
  scrolls: Math.min(Math.max(session.scroll_count, 0) / 100, 1),
  rageClicks: Math.min(Math.max(session.rage_click_count, 0) / 10, 1),
});

const calculateFrictionScore = (session) => {
  const values = normalize(session);
  return Math.round(
    100 *
      (values.inactivity * frictionWeights.inactivity +
        values.scrolls * frictionWeights.scrolls +
        values.rageClicks * frictionWeights.rageClicks),
  );
};

module.exports = { calculateFrictionScore, normalize };
