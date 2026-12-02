
export const validateSignup = (data: any) => {
  const { name, email, password, role } = data;

  if (!name || !email || !password) {
    return "Name, email and password are required";
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return "Invalid email format";
  }

  if (password.length < 6) {
    return "Password must be at least 6 characters";
  }

  if (role && !["attendee", "organizer"].includes(role)) {
    return "Role must be attendee or organizer";
  }

  return null;
};

export const validateLogin = (data: any) => {
  const { email, password } = data;

  if (!email || !password) {
    return "Email and password are required";
  }

  return null;
};
