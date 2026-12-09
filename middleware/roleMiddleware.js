import AppError from "../utils/AppError.js";

export default function allowRoles(...roles) {
  return function roleGuard(request, _response, next) {
    if (!request.user) return next(new AppError("Authentication is required.", 401));
    if (!roles.includes(request.user.role)) return next(new AppError("You do not have permission to perform this action.", 403));
    return next();
  };
}
