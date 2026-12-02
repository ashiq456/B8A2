
import type { Request, Response, NextFunction } from "express";
import {
  createEvent,
  getAllEvents,
  getEventById,
  updateEvent,
  deleteEvent,
} from "./event.service";
import { validateEvent } from "./event.validation";
import AppError from "../../utils/app-error";

export const createEventController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const error = validateEvent(req.body);

    if (error) {
      throw new AppError(error, 400);
    }

    const user = (req as any).user;
    const event = await createEvent(req.body, user.id);

    return res.status(201).json({
      success: true,
      message: "Event created successfully",
      data: event,
    });
  } catch (error) {
    return next(error);
  }
};

export const getAllEventsController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const search = req.query.search as string | undefined;
    const events = await getAllEvents(search);

    return res.status(200).json({
      success: true,
      message: "Events retrieved successfully",
      data: events,
    });
  } catch (error) {
    return next(error);
  }
};

export const getEventByIdController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      throw new AppError("Invalid event ID", 400);
    }

    const event = await getEventById(id);

    if (!event) {
      throw new AppError("Event not found", 404);
    }

    return res.status(200).json({
      success: true,
      message: "Event retrieved successfully",
      data: event,
    });
  } catch (error) {
    return next(error);
  }
};

export const updateEventController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      throw new AppError("Invalid event ID", 400);
    }

    const user = (req as any).user;
    const event = await updateEvent(id, req.body, user.id);

    return res.status(200).json({
      success: true,
      message: "Event updated successfully",
      data: event,
    });
  } catch (error: any) {
    const errors: Record<string, { status: number; message: string }> = {
      EVENT_NOT_FOUND: {
        status: 404,
        message: "Event not found",
      },
      FORBIDDEN: {
        status: 403,
        message: "You do not own this event",
      },
      INVALID_SEATS: {
        status: 400,
        message: "Invalid total seats",
      },
      SEATS_BELOW_SOLD: {
        status: 400,
        message: "Total seats cannot be less than booked seats",
      },
    };

    if (error.message === "No valid fields provided") {
      return next(new AppError(error.message, 400));
    }

    const known = errors[error.message];

    if (known) {
      return next(new AppError(known.message, known.status));
    }

    return next(error);
  }
};

export const deleteEventController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      throw new AppError("Invalid event ID", 400);
    }

    const user = (req as any).user;
    await deleteEvent(id, user.id);

    return res.status(200).json({
      success: true,
      message: "Event deleted successfully",
      data: null,
    });
  } catch (error: any) {
    const errors: Record<string, { status: number; message: string }> = {
      EVENT_NOT_FOUND: {
        status: 404,
        message: "Event not found",
      },
      FORBIDDEN: {
        status: 403,
        message: "You do not own this event",
      },
      EVENT_HAS_BOOKINGS: {
        status: 400,
        message: "Cannot delete event with confirmed bookings",
      },
    };

    const known = errors[error.message];

    if (known) {
      return next(new AppError(known.message, known.status));
    }

    return next(error);
  }
};
