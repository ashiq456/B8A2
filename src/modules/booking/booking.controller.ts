import type { Request, Response, NextFunction } from "express";
import { validateBooking } from "./booking.validation";
import {
  createBooking,
  getMyBookings,
  cancelBooking
} from "./booking.service";
import AppError from "../../utils/app-error";

export const createBookingController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const error = validateBooking(req.body);

    if (error) {
      throw new AppError(error, 400);
    }

    const attendeeId = (req as any).user.id;
    const booking = await createBooking(req.body, attendeeId);

    return res.status(201).json({
      success: true,
      message: "Booking created successfully",
      data: booking,
    });

  } catch (error: any) {
    const errors: Record<string, { status: number; message: string }> = {
      EVENT_NOT_FOUND: { status: 404, message: "Event not found" },
      CANNOT_BOOK_OWN_EVENT: { status: 403, message: "Organizer cannot book their own event" },
      EVENT_DATE_PASSED: { status: 400, message: "Cannot book a past event" },
      INSUFFICIENT_SEATS: { status: 400, message: "Not enough available seats" },
    };

    const knownError = errors[error.message];

    if (knownError) {
      return next(new AppError(knownError.message, knownError.status));
    }

    return next(error);
  }
};

export const getMyBookingsController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const attendeeId = (req as any).user.id;
    const bookings = await getMyBookings(attendeeId);

    return res.status(200).json({
      success: true,
      message: "Bookings retrieved successfully",
      data: bookings,
    });

  } catch (error) {
    return next(error);
  }
};

export const cancelBookingController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const bookingId = Number(req.params.id);
    const attendeeId = (req as any).user.id;

    if (!Number.isInteger(bookingId) || bookingId <= 0) {
      throw new AppError("Invalid booking ID", 400);
    }

    const booking = await cancelBooking(bookingId, attendeeId);

    return res.status(200).json({
      success: true,
      message: "Booking cancelled successfully",
      data: booking,
    });

  } catch (error: any) {
    const errors: Record<string, { status: number; message: string }> = {
      BOOKING_NOT_FOUND: { status: 404, message: "Booking not found" },
      FORBIDDEN: { status: 403, message: "You are not allowed to cancel this booking" },
      ALREADY_CANCELLED: { status: 409, message: "Booking is already cancelled" },
      EVENT_DATE_PASSED: { status: 400, message: "Cannot cancel booking after event date" },
    };

    const knownError = errors[error.message];

    if (knownError) {
      return next(new AppError(knownError.message, knownError.status));
    }

    return next(error);
  }
};