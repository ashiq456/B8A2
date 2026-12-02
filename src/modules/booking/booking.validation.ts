export const validateBooking = (data: any) => {
  const { event_id, tickets_booked } = data;

  if (!event_id || !tickets_booked) {
    return "Event ID and tickets booked are required";
  }

  if (!Number.isInteger(Number(event_id)) || Number(event_id) <= 0) {
    return "Event ID must be a positive integer";
  }

  if (
    !Number.isInteger(Number(tickets_booked)) ||
    Number(tickets_booked) <= 0
  ) {
    return "Tickets booked must be a positive integer";
  }

  return null;
};