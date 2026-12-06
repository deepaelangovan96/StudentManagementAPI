const pool = require('../config/db');

const studentFields = {
  name: { maxLength: 100 },
  register_number: { maxLength: 50 },
  email: { maxLength: 254 },
  phone: { maxLength: 20, optional: true },
  department: { maxLength: 100 },
};

const requiredFields = ['name', 'register_number', 'email', 'department', 'year'];
const allowedFields = new Set([...Object.keys(studentFields), 'year']);

class RequestError extends Error {
  constructor(message, statusCode = 400, details) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
  }
}

function validateStudent(body, { partial = false } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new RequestError('The request body must be a JSON object.');
  }

  const errors = [];
  const unknownFields = Object.keys(body).filter((field) => !allowedFields.has(field));

  if (unknownFields.length > 0) {
    errors.push(`Unknown field(s): ${unknownFields.join(', ')}.`);
  }

  if (!partial) {
    for (const field of requiredFields) {
      if (body[field] === undefined || body[field] === null || body[field] === '') {
        errors.push(`${field} is required.`);
      }
    }
  }

  const values = {};

  for (const [field, rules] of Object.entries(studentFields)) {
    if (body[field] === undefined) {
      continue;
    }

    if (field === 'phone' && body[field] === null && rules.optional) {
      values[field] = null;
      continue;
    }

    if (typeof body[field] !== 'string') {
      errors.push(`${field} must be a string${rules.optional ? ' or null' : ''}.`);
      continue;
    }

    const value = body[field].trim();

    if (!value && !(field === 'phone' && rules.optional)) {
      errors.push(`${field} cannot be empty.`);
    } else if (value.length > rules.maxLength) {
      errors.push(`${field} must be ${rules.maxLength} characters or fewer.`);
    } else if (field === 'email' && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      errors.push('email must be a valid email address.');
    } else {
      values[field] = value || null;
    }
  }

  if (body.year !== undefined) {
    if (!Number.isInteger(body.year) || body.year < 1 || body.year > 255) {
      errors.push('year must be an integer between 1 and 255.');
    } else {
      values.year = body.year;
    }
  }

  if (partial && Object.keys(body).length === 0) {
    errors.push('Provide at least one field to update.');
  }

  if (errors.length > 0) {
    throw new RequestError('Please correct the invalid student data.', 400, errors);
  }

  return values;
}

function parseStudentId(value) {
  if (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value))) {
    throw new RequestError('Student ID must be a positive integer.');
  }

  return Number(value);
}

function asyncHandler(handler) {
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

const getAllStudents = asyncHandler(async (req, res) => {
  const [students] = await pool.execute(
    'SELECT id, name, register_number, email, phone, department, `year`, created_at FROM students ORDER BY id'
  );
  res.json({ success: true, data: students });
});

const getStudentById = asyncHandler(async (req, res) => {
  const id = parseStudentId(req.params.id);
  const [students] = await pool.execute(
    'SELECT id, name, register_number, email, phone, department, `year`, created_at FROM students WHERE id = ?',
    [id]
  );

  if (students.length === 0) {
    throw new RequestError('Student not found.', 404);
  }

  res.json({ success: true, data: students[0] });
});

const createStudent = asyncHandler(async (req, res) => {
  const student = validateStudent(req.body);
  const [result] = await pool.execute(
    'INSERT INTO students (name, register_number, email, phone, department, `year`) VALUES (?, ?, ?, ?, ?, ?)',
    [
      student.name,
      student.register_number,
      student.email,
      student.phone === undefined ? null : student.phone,
      student.department,
      student.year,
    ]
  );

  const [students] = await pool.execute(
    'SELECT id, name, register_number, email, phone, department, `year`, created_at FROM students WHERE id = ?',
    [result.insertId]
  );

  res.status(201).json({
    success: true,
    message: 'Student registered successfully.',
    data: students[0],
  });
});

const updateStudent = asyncHandler(async (req, res) => {
  const id = parseStudentId(req.params.id);
  const student = validateStudent(req.body, { partial: true });
  const fields = Object.keys(student);

  const [result] = await pool.execute(
    `UPDATE students SET ${fields.map((field) => `\`${field}\` = ?`).join(', ')} WHERE id = ?`,
    [...fields.map((field) => student[field]), id]
  );

  if (result.affectedRows === 0) {
    const [existing] = await pool.execute('SELECT id FROM students WHERE id = ?', [id]);
    if (existing.length === 0) {
      throw new RequestError('Student not found.', 404);
    }
  }

  const [students] = await pool.execute(
    'SELECT id, name, register_number, email, phone, department, `year`, created_at FROM students WHERE id = ?',
    [id]
  );

  res.json({
    success: true,
    message: 'Student updated successfully.',
    data: students[0],
  });
});

const deleteStudent = asyncHandler(async (req, res) => {
  const id = parseStudentId(req.params.id);
  const [result] = await pool.execute('DELETE FROM students WHERE id = ?', [id]);

  if (result.affectedRows === 0) {
    throw new RequestError('Student not found.', 404);
  }

  res.json({
    success: true,
    message: 'Student deleted successfully.',
    data: { id },
  });
});

const searchStudents = asyncHandler(async (req, res) => {
  const searchFields = ['name', 'email', 'register_number', 'department'];
  const filters = [];
  const values = [];
  const errors = [];

  for (const field of searchFields) {
    const value = req.query[field];
    if (value === undefined) {
      continue;
    }

    if (typeof value !== 'string' || value.trim() === '') {
      errors.push(`${field} must be a non-empty string.`);
      continue;
    }

    filters.push(`\`${field}\` LIKE ?`);
    values.push(`%${value.trim()}%`);
  }

  if (errors.length > 0) {
    throw new RequestError('Please provide valid search filters.', 400, errors);
  }

  if (filters.length === 0) {
    throw new RequestError(
      'Provide at least one search parameter: name, email, register_number, or department.'
    );
  }

  const [students] = await pool.execute(
    `SELECT id, name, register_number, email, phone, department, \`year\`, created_at FROM students WHERE ${filters.join(' AND ')} ORDER BY id`,
    values
  );

  res.json({ success: true, data: students });
});

function handleError(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  if (error.code === 'ER_DUP_ENTRY') {
    const duplicateField = error.message.includes('uq_students_register_number')
      ? 'register number'
      : error.message.includes('uq_students_email')
        ? 'email'
        : 'a unique field';

    return res.status(409).json({
      success: false,
      error: { message: `A student with that ${duplicateField} already exists.` },
    });
  }

  if (error instanceof RequestError) {
    const response = { success: false, error: { message: error.message } };
    if (error.details) {
      response.error.details = error.details;
    }
    return res.status(error.statusCode).json(response);
  }

  if (error instanceof SyntaxError && error.status === 400 && 'body' in error) {
    return res.status(400).json({
      success: false,
      error: { message: 'Request body contains invalid JSON.' },
    });
  }

  if (
    error.code === 'ECONNREFUSED'
    || error.code === 'ECONNRESET'
    || error.code === 'ETIMEDOUT'
    || error.code === 'EHOSTUNREACH'
    || error.code === 'ENOTFOUND'
    || error.code === 'ER_ACCESS_DENIED_ERROR'
    || error.code === 'ER_BAD_DB_ERROR'
    || error.code === 'PROTOCOL_CONNECTION_LOST'
    || error.code === 'PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED'
  ) {
    console.error('Database request failed:', error.message);
    return res.status(503).json({
      success: false,
      error: { message: 'The database is unavailable. Check the MySQL service and configuration.' },
    });
  }

  console.error('API request failed:', error);
  return res.status(500).json({
    success: false,
    error: { message: 'An unexpected server error occurred.' },
  });
}

module.exports = {
  createStudent,
  deleteStudent,
  getAllStudents,
  getStudentById,
  handleError,
  searchStudents,
  updateStudent,
};
