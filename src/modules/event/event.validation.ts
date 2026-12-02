
export const validateEvent = (data: any) => {
  const {
    title,
    description,
    category,
    date,
    location,
    total_seats,
    price,
  } = data;

  if (
    !title ||
    !description ||
    !category ||
    !date ||
    !location ||
    total_seats === undefined ||
    price === undefined
  ) {
    return "All event fields are required";
  }

  if (isNaN(Date.parse(date))) {
    return "Invalid event date";
  }

  if (!Number.isInteger(Number(total_seats)) || Number(total_seats) <= 0) {
    return "Total seats must be a positive integer";
  }

  if (!Number.isFinite(Number(price)) || Number(price) < 0) {
    return "Price must be zero or greater";
  }

  return null;
};
