import AppError from "../utils/AppError.js";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phonePattern = /^\+?[0-9\s().-]{7,20}$/;
const bloodGroups = ["O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-"];

export function validateRegistration(request, _response, next) {
  const { fullName, email, phone, password, role } = request.body || {};
  const errors = [];
  if (typeof fullName !== "string" || fullName.trim().length < 2) errors.push({ field: "fullName", message: "Full name must be at least 2 characters." });
  if (typeof email !== "string" || !emailPattern.test(email)) errors.push({ field: "email", message: "Enter a valid email address." });
  if (typeof phone !== "string" || !phonePattern.test(phone)) errors.push({ field: "phone", message: "Enter a valid phone number." });
  if (typeof password !== "string" || password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    errors.push({ field: "password", message: "Password must be at least 8 characters and include a letter and a number." });
  }
  if (role && !["Donor", "Patient / Requester", "Hospital", "Blood Bank"].includes(role)) {
    errors.push({ field: "role", message: "Choose a supported non-admin account role." });
  }
  if (errors.length) return next(new AppError("Request validation failed.", 422, errors));
  return next();
}

export function validateLogin(request, _response, next) {
  if (!request.body?.email || !request.body?.password) {
    return next(new AppError("Email and password are required.", 422, [
      ...(!request.body?.email ? [{ field: "email", message: "Email is required." }] : []),
      ...(!request.body?.password ? [{ field: "password", message: "Password is required." }] : []),
    ]));
  }
  return next();
}

export function validateBloodRequest(request, _response, next) {
  const body = request.body || {};
  const errors = [];
  if (typeof body.patientName !== "string" || body.patientName.trim().length < 2) errors.push({ field: "patientName", message: "Patient name is required." });
  if (!bloodGroups.includes(body.bloodGroup)) errors.push({ field: "bloodGroup", message: "Choose a valid blood group." });
  if (!Number.isInteger(Number(body.units)) || Number(body.units) < 1 || Number(body.units) > 50) errors.push({ field: "units", message: "Units must be a whole number between 1 and 50." });
  if (!["Critical", "High", "Normal"].includes(body.priority || "Normal")) errors.push({ field: "priority", message: "Priority must be Critical, High, or Normal." });
  if (request.user?.role !== "Hospital") {
    if (typeof body.hospitalName !== "string" || !body.hospitalName.trim()) errors.push({ field: "hospitalName", message: "Hospital name is required." });
    if (typeof body.location !== "string" || !body.location.trim()) errors.push({ field: "location", message: "Location is required." });
    if (typeof body.contactNumber !== "string" || !phonePattern.test(body.contactNumber)) errors.push({ field: "contactNumber", message: "Enter a valid contact number." });
  }
  if (body.requiredAt && Number.isNaN(Date.parse(body.requiredAt))) errors.push({ field: "requiredAt", message: "Required time must be a valid date." });
  if (errors.length) return next(new AppError("Request validation failed.", 422, errors));
  return next();
}

export function validateBloodRequestUpdate(request, _response, next) {
  const body = request.body || {};
  const errors = [];
  const allowedFields = ["patientName", "bloodGroup", "units", "hospitalName", "location", "contactNumber", "priority", "requiredAt", "additionalInformation"];
  if (!Object.keys(body).some(field => allowedFields.includes(field))) errors.push({ field: "body", message: "Provide at least one editable request field." });
  if (Object.hasOwn(body, "patientName") && (typeof body.patientName !== "string" || body.patientName.trim().length < 2)) errors.push({ field: "patientName", message: "Patient name must be at least 2 characters." });
  if (Object.hasOwn(body, "bloodGroup") && !bloodGroups.includes(body.bloodGroup)) errors.push({ field: "bloodGroup", message: "Choose a valid blood group." });
  if (Object.hasOwn(body, "units") && (!Number.isInteger(Number(body.units)) || Number(body.units) < 1 || Number(body.units) > 50)) errors.push({ field: "units", message: "Units must be a whole number between 1 and 50." });
  if (Object.hasOwn(body, "priority") && !["Critical", "High", "Normal"].includes(body.priority)) errors.push({ field: "priority", message: "Priority must be Critical, High, or Normal." });
  if (Object.hasOwn(body, "contactNumber") && (typeof body.contactNumber !== "string" || !phonePattern.test(body.contactNumber))) errors.push({ field: "contactNumber", message: "Enter a valid contact number." });
  if (Object.hasOwn(body, "requiredAt") && body.requiredAt && Number.isNaN(Date.parse(body.requiredAt))) errors.push({ field: "requiredAt", message: "Required time must be a valid date." });
  for (const field of ["hospitalName", "location", "additionalInformation"]) {
    if (Object.hasOwn(body, field) && (typeof body[field] !== "string" || !body[field].trim())) errors.push({ field, message: `${field} must be a non-empty string.` });
  }
  if (errors.length) return next(new AppError("Request validation failed.", 422, errors));
  return next();
}

export function validateBloodGroup(request, _response, next) {
  const group = request.body?.bloodGroup;
  const queryGroup = request.query?.bloodGroup;
  const recipientGroup = request.query?.recipientBloodGroup;
  if ([group, queryGroup, recipientGroup].some(value => value && !bloodGroups.includes(value))) {
    return next(new AppError("Invalid blood group.", 422, [{ field: "bloodGroup", message: "Choose one of the eight supported blood groups." }]));
  }
  return next();
}
