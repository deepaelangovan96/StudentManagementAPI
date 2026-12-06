const express = require('express');
const {
  createStudent,
  deleteStudent,
  getAllStudents,
  getStudentById,
  searchStudents,
  updateStudent,
} = require('../controllers/studentController');

const router = express.Router();

router.get('/search', searchStudents);
router.get('/', getAllStudents);
router.get('/:id', getStudentById);
router.post('/', createStudent);
router.put('/:id', updateStudent);
router.delete('/:id', deleteStudent);

module.exports = router;
