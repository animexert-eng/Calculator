import pathlib
import sys
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
from app import safe_eval_arithmetic


class TestSafeEvalArithmetic(unittest.TestCase):
    def test_basic_arithmetic(self):
        self.assertEqual(safe_eval_arithmetic("2 + 3 * 4"), 14)
        self.assertEqual(safe_eval_arithmetic("(2 + 3) × 4"), 20)
        self.assertEqual(safe_eval_arithmetic("10 ÷ 4"), 2.5)
        self.assertEqual(safe_eval_arithmetic("-5 + 8"), 3)

    def test_rejects_division_by_zero_and_unsafe_code(self):
        with self.assertRaises(ZeroDivisionError):
            safe_eval_arithmetic("10 / 0")
        with self.assertRaises(ValueError):
            safe_eval_arithmetic("__import__('os').system('echo hi')")
        with self.assertRaises(ValueError):
            safe_eval_arithmetic("")


if __name__ == "__main__":
    unittest.main()
