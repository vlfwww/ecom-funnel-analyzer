const express = require("express");
const router = express.Router();

const {
  createProduct,
  deleteProduct,
  getProducts,
  updateProduct,
} = require("../controllers/productController");
const { getUsers } = require("../controllers/userController");
const {
  loginUser,
  changePassword,
  logoutUser,
  refreshAccessToken,
  registerUser,
} = require("../controllers/authController");
const { requireAuth, requireRole } = require("../middleware/requireAuth");
const {
  trackStep,
  getFunnelAnalytics,
} = require("../controllers/trackingController");
const {
  createOrder,
  getOrders,
  updateOrderStatus,
} = require("../controllers/orderController");
const { acceptTelemetry } = require("../controllers/telemetryController");
const {
  getSessions,
  getSessionEvents,
} = require("../controllers/sessionAnalyticsController");
const { askAssistant } = require("../controllers/assistantController");

router.get("/products", requireAuth, getProducts);
router.post("/products", requireAuth, requireRole("admin"), createProduct);
router.put("/products/:id", requireAuth, requireRole("admin"), updateProduct);
router.delete(
  "/products/:id",
  requireAuth,
  requireRole("admin"),
  deleteProduct,
);
router.get("/users", requireAuth, requireRole("admin"), getUsers);
router.post("/auth/register", registerUser);
router.post("/auth/login", loginUser);
router.post("/auth/refresh", refreshAccessToken);
router.post("/auth/logout", logoutUser);
router.post("/auth/change-password", requireAuth, changePassword);
router.post("/track", trackStep);
router.post("/telemetry", acceptTelemetry);
router.get(
  "/analytics/funnel",
  requireAuth,
  requireRole("admin", "analyst"),
  getFunnelAnalytics,
);
router.get(
  "/analytics/sessions",
  requireAuth,
  requireRole("admin", "analyst"),
  getSessions,
);
router.get(
  "/analytics/sessions/:sessionUuid/events",
  requireAuth,
  requireRole("admin", "analyst"),
  getSessionEvents,
);
router.post(
  "/admin/assistant",
  requireAuth,
  requireRole("admin"),
  askAssistant,
);
router.get("/orders", requireAuth, requireRole("admin"), getOrders);
router.get("/orders/me", requireAuth, getOrders);
router.patch(
  "/orders/:id/status",
  requireAuth,
  requireRole("admin"),
  updateOrderStatus,
);
router.post("/order", requireAuth, requireRole("client", "analyst"), createOrder);

module.exports = router;
