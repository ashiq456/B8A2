
import { Router } from "express";
import {
  createEventController,
  getAllEventsController,
  getEventByIdController,
  updateEventController,
  deleteEventController,
} from "./event.controller";

import {
  authenticate,
  authorizeOrganizer,
} from "../../middleware/auth.middleware";

const router = Router();

router.post("/", authenticate, authorizeOrganizer, createEventController);

router.get("/", getAllEventsController);
router.get("/:id", getEventByIdController);

router.patch("/:id", authenticate, authorizeOrganizer, updateEventController);

router.delete("/:id", authenticate, authorizeOrganizer, deleteEventController);

export default router;
