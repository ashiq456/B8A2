import { Router } from "express";
import {
  createBookingController,
  getMyBookingsController,
  cancelBookingController,
} from "./booking.controller";
import { authenticate } from "../../middleware/auth.middleware";

const router = Router();

router.post("/", authenticate, createBookingController);
router.get("/", authenticate, getMyBookingsController);
router.patch("/:id/cancel", authenticate, cancelBookingController);

export default router;
