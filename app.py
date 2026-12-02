"""
app.py - Modern Python Calculator Application
Features:
- Dual-line display (expression & result)
- Standard & Scientific math operations
- Full keyboard input support
- Calculation history panel
"""

import ast
import math
import operator
import pathlib
import sys
import tkinter as tk
from tkinter import ttk, messagebox


def get_resource_path(relative_path: str) -> pathlib.Path:
    """Resolve bundled resource paths in both source and PyInstaller builds."""
    base_dir = pathlib.Path(getattr(sys, "_MEIPASS", pathlib.Path(__file__).resolve().parent))
    return base_dir / relative_path


_BINARY_OPS = {
    ast.Add: operator.add,
    ast.Sub: operator.sub,
    ast.Mult: operator.mul,
    ast.Div: operator.truediv,
}

_UNARY_OPS = {
    ast.UAdd: operator.pos,
    ast.USub: operator.neg,
}


def safe_eval_arithmetic(expression: str):
    """Evaluate a basic arithmetic expression safely using Python's AST (no eval())."""
    sanitized = expression.replace("×", "*").replace("÷", "/").strip()
    if not sanitized:
        raise ValueError("Empty expression")
    tree = ast.parse(sanitized, mode="eval")

    def _eval_node(node):
        if isinstance(node, ast.Expression):
            return _eval_node(node.body)
        if isinstance(node, ast.Constant) and isinstance(node.value, (int, float)) and not isinstance(node.value, bool):
            return node.value
        if isinstance(node, ast.UnaryOp) and type(node.op) in _UNARY_OPS:
            return _UNARY_OPS[type(node.op)](_eval_node(node.operand))
        if isinstance(node, ast.BinOp) and type(node.op) in _BINARY_OPS:
            left = _eval_node(node.left)
            right = _eval_node(node.right)
            if isinstance(node.op, ast.Div) and right == 0:
                raise ZeroDivisionError("division by zero")
            return _BINARY_OPS[type(node.op)](left, right)
        raise ValueError("Unsupported expression")

    return _eval_node(tree)


class CalculatorApp:
    def __init__(self, root: tk.Tk):
        self.root = root
        self.root.title("Calculator v2.0")
        self.root.geometry("380x560")
        self.root.minsize(340, 500)
        self.root.configure(bg="#1e1e2e")
        self._set_window_icon()

        self.current_expression = ""
        self.history = []
        self.memory = 0.0

        self._setup_styles()
        self._build_ui()
        self._bind_keys()

    def _set_window_icon(self):
        icon_path = get_resource_path("assets/calculator.ico")
        if icon_path.exists():
            try:
                self.root.iconbitmap(default=str(icon_path))
            except tk.TclError:
                pass

    def _setup_styles(self):
        self.colors = {
            "bg": "#1e1e2e",
            "display_bg": "#181825",
            "text": "#cdd6f4",
            "subtext": "#a6adc8",
            "btn_num": "#313244",
            "btn_num_active": "#45475a",
            "btn_op": "#89b4fa",
            "btn_op_active": "#b4befe",
            "btn_op_text": "#11111b",
            "btn_fn": "#45475a",
            "btn_clear": "#f38ba8",
            "btn_clear_text": "#11111b",
            "btn_equal": "#a6e3a1",
            "btn_equal_text": "#11111b",
        }

    def _build_ui(self):
        # Display Area
        display_frame = tk.Frame(self.root, bg=self.colors["display_bg"], padx=15, pady=15)
        display_frame.pack(fill="x", padx=12, pady=(12, 6))

        self.expr_label = tk.Label(
            display_frame,
            text="",
            anchor="e",
            bg=self.colors["display_bg"],
            fg=self.colors["subtext"],
            font=("Segoe UI", 12),
        )
        self.expr_label.pack(fill="x")

        self.result_label = tk.Label(
            display_frame,
            text="0",
            anchor="e",
            bg=self.colors["display_bg"],
            fg=self.colors["text"],
            font=("Segoe UI", 28, "bold"),
        )
        self.result_label.pack(fill="x")

        # Keypad Grid
        btn_frame = tk.Frame(self.root, bg=self.colors["bg"])
        btn_frame.pack(fill="both", expand=True, padx=12, pady=6)

        for r in range(6):
            btn_frame.rowconfigure(r, weight=1)
        for c in range(4):
            btn_frame.columnconfigure(c, weight=1)

        layout = [
            [("MC", self._mem_clear), ("MR", self._mem_recall), ("M+", self._mem_add), ("C", self._clear)],
            [("sin", lambda: self._apply_func("sin")), ("cos", lambda: self._apply_func("cos")), ("√", lambda: self._apply_func("sqrt")), ("÷", lambda: self._add_op("/"))],
            [("7", lambda: self._add_digit("7")), ("8", lambda: self._add_digit("8")), ("9", lambda: self._add_digit("9")), ("×", lambda: self._add_op("*"))],
            [("4", lambda: self._add_digit("4")), ("5", lambda: self._add_digit("5")), ("6", lambda: self._add_digit("6")), ("-", lambda: self._add_op("-"))],
            [("1", lambda: self._add_digit("1")), ("2", lambda: self._add_digit("2")), ("3", lambda: self._add_digit("3")), ("+", lambda: self._add_op("+"))],
            [("±", self._negate), ("0", lambda: self._add_digit("0")), (".", lambda: self._add_digit(".")), ("=", self._calculate)],
        ]

        for r_idx, row in enumerate(layout):
            for c_idx, (text, cmd) in enumerate(row):
                bg = self.colors["btn_num"]
                fg = self.colors["text"]

                if text in ["+", "-", "×", "÷"]:
                    bg = self.colors["btn_op"]
                    fg = self.colors["btn_op_text"]
                elif text == "=":
                    bg = self.colors["btn_equal"]
                    fg = self.colors["btn_equal_text"]
                elif text == "C":
                    bg = self.colors["btn_clear"]
                    fg = self.colors["btn_clear_text"]
                elif text in ["MC", "MR", "M+", "sin", "cos", "√", "±"]:
                    bg = self.colors["btn_fn"]
                    fg = self.colors["text"]

                btn = tk.Button(
                    btn_frame,
                    text=text,
                    command=cmd,
                    bg=bg,
                    fg=fg,
                    font=("Segoe UI", 13, "bold"),
                    relief="flat",
                    activebackground=self.colors["btn_num_active"],
                    cursor="hand2",
                )
                btn.grid(row=r_idx, column=c_idx, sticky="nsew", padx=3, pady=3)

    def _bind_keys(self):
        for digit in "0123456789":
            self.root.bind(digit, lambda e, d=digit: self._add_digit(d))
        self.root.bind(".", lambda e: self._add_digit("."))
        self.root.bind("+", lambda e: self._add_op("+"))
        self.root.bind("-", lambda e: self._add_op("-"))
        self.root.bind("*", lambda e: self._add_op("*"))
        self.root.bind("/", lambda e: self._add_op("/"))
        self.root.bind("<Return>", lambda e: self._calculate())
        self.root.bind("<KP_Enter>", lambda e: self._calculate())
        self.root.bind("<BackSpace>", lambda e: self._backspace())
        self.root.bind("<Escape>", lambda e: self._clear())

    def _add_digit(self, digit: str):
        if self.current_expression == "0" and digit != ".":
            self.current_expression = digit
        else:
            self.current_expression += digit
        self.result_label.config(text=self.current_expression or "0")

    def _add_op(self, op: str):
        stripped = self.current_expression.rstrip()
        if not stripped and op == "-":
            self.current_expression = "-"
        elif stripped and stripped[-1] not in "+-*/":
            self.current_expression = f"{stripped} {op} "
        self.expr_label.config(text=self.current_expression)
        self.result_label.config(text="0")

    def _apply_func(self, func_name: str):
        try:
            val = float(self.result_label.cget("text"))
            if func_name == "sin":
                res = math.sin(math.radians(val))
            elif func_name == "cos":
                res = math.cos(math.radians(val))
            elif func_name == "sqrt":
                if val < 0:
                    raise ValueError("Negative root")
                res = math.sqrt(val)
            self._set_result(res)
            self.current_expression = self.result_label.cget("text")
        except Exception:
            self.result_label.config(text="Error")

    def _negate(self):
        try:
            val = float(self.result_label.cget("text"))
            self._set_result(-val)
            self.current_expression = self.result_label.cget("text")
        except Exception:
            pass

    def _mem_clear(self):
        self.memory = 0.0

    def _mem_recall(self):
        self._set_result(self.memory)
        self.current_expression = self.result_label.cget("text")

    def _mem_add(self):
        try:
            self.memory += float(self.result_label.cget("text"))
        except Exception:
            pass

    def _backspace(self):
        self.current_expression = self.current_expression.strip()[:-1].strip()
        self.result_label.config(text=self.current_expression or "0")

    def _clear(self):
        self.current_expression = ""
        self.expr_label.config(text="")
        self.result_label.config(text="0")

    def _calculate(self):
        if not self.current_expression:
            return
        try:
            result = safe_eval_arithmetic(self.current_expression)
            self.expr_label.config(text=f"{self.current_expression} =")
            self._set_result(result)
            self.history.append((self.current_expression, result))
            self.current_expression = str(result)
        except ZeroDivisionError:
            self.result_label.config(text="Cannot divide by 0")
        except Exception:
            self.result_label.config(text="Error")

    def _set_result(self, val):
        if isinstance(val, float) and val.is_integer():
            val = int(val)
        self.result_label.config(text=f"{val:.8g}" if isinstance(val, float) else str(val))


if __name__ == "__main__":
    root = tk.Tk()
    app = CalculatorApp(root)
    root.mainloop()