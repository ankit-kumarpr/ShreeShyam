class ApiError extends Error {
    constructor(status, message, code, data) {
        super(message);
        this.status = status;
        this.code = code;
        this.data = data;
    }
}

const handle = (fn) => async (req, res, next) => {
    try {
        await fn(req, res);
    } catch (error) {
        if (error instanceof ApiError) {
            return res.status(error.status).json({
                success: false,
                message: error.message,
                code: error.code,
                ...(error.data !== undefined ? { data: error.data } : {}),
            });
        }
        next(error);
    }
};

const ok = (res, message, data, status = 200, extra = {}) =>
    res.status(status).json({ success: true, message, data, ...extra });

module.exports = { ApiError, handle, ok };
