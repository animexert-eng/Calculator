/**
 * js/evaluator.js
 * Safe, eval()-free mathematical expression tokenizer, Shunting-Yard parser,
 * and RPN evaluator supporting basic arithmetic and scientific operations.
 */

(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory();
  } else {
    root.CalculatorEvaluator = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const CONSTANTS = {
    pi: Math.PI,
    "π": Math.PI,
    e: Math.E,
  };

  const FUNCTIONS = new Set([
    "sin",
    "cos",
    "tan",
    "asin",
    "acos",
    "atan",
    "sinh",
    "cosh",
    "tanh",
    "sqrt",
    "cbrt",
    "log",
    "ln",
    "abs",
    "exp",
    "pow10",
  ]);

  const PRECEDENCE = {
    "+": 1,
    "-": 1,
    "*": 2,
    "/": 2,
    "%": 2,
    "u+": 3,
    "u-": 3,
    "^": 4,
    "!": 5,
  };

  const RIGHT_ASSOCIATIVE = new Set(["^", "u+", "u-"]);

  class CalculationError extends Error {
    constructor(message, code = "CALC_ERROR") {
      super(message);
      this.name = "CalculationError";
      this.code = code;
    }
  }

  /**
   * Normalize display operators (×, ÷, −, √, π) to canonical ASCII tokens.
   */
  function normalizeExpression(raw) {
    if (typeof raw !== "string") {
      throw new CalculationError("Expression must be a string", "INVALID_INPUT");
    }
    return raw
      .replace(/\u00d7/g, "*") // ×
      .replace(/\u00f7/g, "/") // ÷
      .replace(/\u2212/g, "-") // −
      .replace(/\u221a/g, "sqrt") // √
      .replace(/\u03c0/g, "pi") // π
      .replace(/,/g, "")
      .trim();
  }

  function isDigit(ch) {
    return ch >= "0" && ch <= "9";
  }

  function isAlpha(ch) {
    return (ch >= "a" && ch <= "z") || (ch >= "A" && ch <= "Z");
  }

  function tokenize(raw) {
    const input = normalizeExpression(raw);
    if (!input) {
      throw new CalculationError("Empty expression", "EMPTY_EXPRESSION");
    }

    const tokens = [];
    let i = 0;

    while (i < input.length) {
      const ch = input[i];

      if (ch === " " || ch === "\t" || ch === "\n" || ch === "\r") {
        i += 1;
        continue;
      }

      // Number literal (supports decimals and scientific notation like 1.5e-4)
      if (isDigit(ch) || (ch === "." && i + 1 < input.length && isDigit(input[i + 1]))) {
        let numStr = "";
        let hasDot = false;

        while (i < input.length && (isDigit(input[i]) || input[i] === ".")) {
          if (input[i] === ".") {
            if (hasDot) {
              throw new CalculationError("Invalid number format", "INVALID_NUMBER");
            }
            hasDot = true;
          }
          numStr += input[i];
          i += 1;
        }

        // Optional scientific exponent part:
        // - uppercase 'E' (from EE key): e.g. 2E3, 2E-4, 2E+4 (incomplete '2E' throws)
        // - lowercase 'e' with explicit sign: e.g. 1.5e+20, 4e-8 (so '2e3' remains 2 * e * 3)
        if (i < input.length && (input[i] === "E" || input[i] === "e")) {
          const isExplicitSci =
            input[i] === "E" ||
            ((input[i + 1] === "+" || input[i + 1] === "-") && isDigit(input[i + 2]));

          if (isExplicitSci) {
            numStr += input[i];
            i += 1;
            if (input[i] === "+" || input[i] === "-") {
              numStr += input[i];
              i += 1;
            }
            if (i >= input.length || !isDigit(input[i])) {
              throw new CalculationError("Incomplete scientific exponent", "INVALID_NUMBER");
            }
            while (i < input.length && isDigit(input[i])) {
              numStr += input[i];
              i += 1;
            }
          }
        }

        const value = Number(numStr);
        if (!Number.isFinite(value)) {
          throw new CalculationError("Number out of range", "OVERFLOW");
        }
        tokens.push({ type: "number", value });
        continue;
      }

      // Identifier: function or constant
      if (isAlpha(ch)) {
        let ident = "";
        while (i < input.length && (isAlpha(input[i]) || isDigit(input[i]))) {
          ident += input[i];
          i += 1;
        }
        const lower = ident.toLowerCase();
        if (FUNCTIONS.has(lower)) {
          tokens.push({ type: "func", value: lower });
        } else if (Object.prototype.hasOwnProperty.call(CONSTANTS, lower)) {
          tokens.push({ type: "const", value: lower, numeric: CONSTANTS[lower] });
        } else {
          throw new CalculationError(`Unknown identifier: ${ident}`, "UNKNOWN_IDENTIFIER");
        }
        continue;
      }

      if (ch === "(") {
        tokens.push({ type: "lparen", value: "(" });
        i += 1;
        continue;
      }

      if (ch === ")") {
        tokens.push({ type: "rparen", value: ")" });
        i += 1;
        continue;
      }

      if (ch === "+" || ch === "-" || ch === "*" || ch === "/" || ch === "^" || ch === "%" || ch === "!") {
        tokens.push({ type: "op", value: ch });
        i += 1;
        continue;
      }

      throw new CalculationError(`Unexpected character: ${ch}`, "UNEXPECTED_CHAR");
    }

    return insertImplicitMultiplication(tokens);
  }

  function isValueEnd(token) {
    return (
      token.type === "number" ||
      token.type === "const" ||
      token.type === "rparen" ||
      (token.type === "op" && token.value === "!")
    );
  }

  function isValueStart(token) {
    return (
      token.type === "number" ||
      token.type === "const" ||
      token.type === "func" ||
      token.type === "lparen"
    );
  }

  function insertImplicitMultiplication(tokens) {
    const output = [];
    for (let i = 0; i < tokens.length; i += 1) {
      const current = tokens[i];
      if (i > 0 && isValueEnd(tokens[i - 1]) && isValueStart(current)) {
        output.push({ type: "op", value: "*" });
      }
      output.push(current);
    }
    return output;
  }

  function toRPN(tokens) {
    const output = [];
    const stack = [];

    for (let i = 0; i < tokens.length; i += 1) {
      const token = tokens[i];
      const prev = i > 0 ? tokens[i - 1] : null;

      if (token.type === "number") {
        output.push(token);
        continue;
      }

      if (token.type === "const") {
        output.push({ type: "number", value: token.numeric });
        continue;
      }

      if (token.type === "func") {
        // Require a following '(' or value token; e.g. 'sin(30)' or 'sqrt 9'
        if (i + 1 >= tokens.length) {
          throw new CalculationError(`Missing argument for ${token.value}`, "MISSING_ARGUMENT");
        }
        stack.push(token);
        continue;
      }

      if (token.type === "lparen") {
        stack.push(token);
        continue;
      }

      if (token.type === "rparen") {
        let foundLeft = false;
        while (stack.length > 0) {
          const top = stack.pop();
          if (top.type === "lparen") {
            foundLeft = true;
            break;
          }
          output.push(top);
        }
        if (!foundLeft) {
          throw new CalculationError("Mismatched parentheses", "MISMATCHED_PARENS");
        }
        if (stack.length > 0 && stack[stack.length - 1].type === "func") {
          output.push(stack.pop());
        }
        continue;
      }

      if (token.type === "op") {
        let op = token.value;
        const isUnaryPosition =
          prev === null ||
          prev.type === "lparen" ||
          prev.type === "func" ||
          (prev.type === "op" && prev.value !== "!");

        if ((op === "+" || op === "-") && isUnaryPosition) {
          op = op === "-" ? "u-" : "u+";
        } else if (op !== "!" && isUnaryPosition) {
          throw new CalculationError("Invalid operator placement", "SYNTAX_ERROR");
        }

        if (op === "!" && (prev === null || !isValueEnd(prev))) {
          throw new CalculationError("Invalid factorial placement", "SYNTAX_ERROR");
        }

        const currentToken = { type: "op", value: op };
        const prec = PRECEDENCE[op];

        // Prefix unary operators bind to their right operand and never pop operators to their left.
        if (op !== "u-" && op !== "u+") {
          while (stack.length > 0) {
            const top = stack[stack.length - 1];
            if (top.type === "func") {
              output.push(stack.pop());
              continue;
            }
            if (top.type === "op") {
              const topPrec = PRECEDENCE[top.value];
              if (
                (!RIGHT_ASSOCIATIVE.has(op) && topPrec >= prec) ||
                (RIGHT_ASSOCIATIVE.has(op) && topPrec > prec)
              ) {
                output.push(stack.pop());
                continue;
              }
            }
            break;
          }
        }

        stack.push(currentToken);
      }
    }

    while (stack.length > 0) {
      const top = stack.pop();
      if (top.type === "lparen" || top.type === "rparen") {
        throw new CalculationError("Mismatched parentheses", "MISMATCHED_PARENS");
      }
      output.push(top);
    }

    return output;
  }

  function factorial(n) {
    if (!Number.isInteger(n) || n < 0) {
      throw new CalculationError("Factorial requires a non-negative integer", "DOMAIN_ERROR");
    }
    if (n > 170) {
      throw new CalculationError("Result out of range", "OVERFLOW");
    }
    let acc = 1;
    for (let i = 2; i <= n; i += 1) {
      acc *= i;
    }
    return acc;
  }

  function cleanTrig(val, angleUnit) {
    if (Math.abs(val) < 1e-12) return 0;
    return angleUnit === "DEG" ? parseFloat(val.toPrecision(12)) : val;
  }

  function applyFunction(name, arg, angleUnit) {
    const toRadians = (x) => (angleUnit === "DEG" ? (x * Math.PI) / 180 : x);
    const fromRadians = (x) => (angleUnit === "DEG" ? (x * 180) / Math.PI : x);

    switch (name) {
      case "sin":
        return cleanTrig(Math.sin(toRadians(arg)), angleUnit);
      case "cos":
        return cleanTrig(Math.cos(toRadians(arg)), angleUnit);
      case "tan": {
        const rad = toRadians(arg);
        if (Math.abs(Math.cos(rad)) < 1e-12) {
          throw new CalculationError("Undefined tangent value", "DOMAIN_ERROR");
        }
        return cleanTrig(Math.tan(rad), angleUnit);
      }
      case "asin":
        if (arg < -1 || arg > 1) {
          throw new CalculationError("asin domain is [-1, 1]", "DOMAIN_ERROR");
        }
        return cleanTrig(fromRadians(Math.asin(arg)), angleUnit);
      case "acos":
        if (arg < -1 || arg > 1) {
          throw new CalculationError("acos domain is [-1, 1]", "DOMAIN_ERROR");
        }
        return cleanTrig(fromRadians(Math.acos(arg)), angleUnit);
      case "atan":
        return cleanTrig(fromRadians(Math.atan(arg)), angleUnit);
      case "sinh":
        return Math.sinh(arg);
      case "cosh":
        return Math.cosh(arg);
      case "tanh":
        return Math.tanh(arg);
      case "sqrt":
        if (arg < 0) {
          throw new CalculationError("Cannot take square root of negative number", "DOMAIN_ERROR");
        }
        return Math.sqrt(arg);
      case "cbrt":
        return Math.cbrt(arg);
      case "log":
        if (arg <= 0) {
          throw new CalculationError("Logarithm requires a positive number", "DOMAIN_ERROR");
        }
        return Math.log10(arg);
      case "ln":
        if (arg <= 0) {
          throw new CalculationError("Natural log requires a positive number", "DOMAIN_ERROR");
        }
        return Math.log(arg);
      case "abs":
        return Math.abs(arg);
      case "exp":
        return Math.exp(arg);
      case "pow10":
        return Math.pow(10, arg);
      default:
        throw new CalculationError(`Unsupported function: ${name}`, "UNKNOWN_FUNCTION");
    }
  }

  function evaluateRPN(rpn, angleUnit) {
    const stack = [];

    for (const token of rpn) {
      if (token.type === "number") {
        stack.push(token.value);
        continue;
      }

      if (token.type === "func") {
        if (stack.length < 1) {
          throw new CalculationError(`Missing argument for ${token.value}`, "MISSING_ARGUMENT");
        }
        const arg = stack.pop();
        const res = applyFunction(token.value, arg, angleUnit);
        if (!Number.isFinite(res)) {
          throw new CalculationError("Result out of range", "OVERFLOW");
        }
        stack.push(res);
        continue;
      }

      if (token.type === "op") {
        if (token.value === "u-" || token.value === "u+" || token.value === "!") {
          if (stack.length < 1) {
            throw new CalculationError("Invalid expression", "SYNTAX_ERROR");
          }
          const a = stack.pop();
          let res;
          if (token.value === "u-") res = a === 0 ? 0 : -a;
          else if (token.value === "u+") res = a;
          else res = factorial(a);
          if (!Number.isFinite(res)) {
            throw new CalculationError("Result out of range", "OVERFLOW");
          }
          stack.push(res);
          continue;
        }

        if (stack.length < 2) {
          throw new CalculationError("Invalid expression", "SYNTAX_ERROR");
        }
        const b = stack.pop();
        const a = stack.pop();
        let res;

        switch (token.value) {
          case "+":
            res = a + b;
            break;
          case "-":
            res = a - b;
            break;
          case "*":
            res = a * b;
            break;
          case "/":
            if (b === 0) {
              throw new CalculationError("Cannot divide by zero", "DIVIDE_BY_ZERO");
            }
            res = a / b;
            break;
          case "%":
            if (b === 0) {
              throw new CalculationError("Cannot divide by zero", "DIVIDE_BY_ZERO");
            }
            res = a % b;
            break;
          case "^":
            res = Math.pow(a, b);
            break;
          default:
            throw new CalculationError(`Unsupported operator: ${token.value}`, "SYNTAX_ERROR");
        }

        if (Number.isNaN(res)) {
          throw new CalculationError("Undefined mathematical result", "DOMAIN_ERROR");
        }
        if (!Number.isFinite(res)) {
          throw new CalculationError("Result out of range", "OVERFLOW");
        }
        stack.push(res);
      }
    }

    if (stack.length !== 1) {
      throw new CalculationError("Invalid expression", "SYNTAX_ERROR");
    }

    const finalVal = stack[0];
    return finalVal === 0 ? 0 : finalVal;
  }

  /**
   * Safely evaluate a mathematical expression without eval().
   * @param {string} expression
   * @param {{ angleUnit?: "DEG" | "RAD" }} [options]
   * @returns {number}
   */
  function evaluate(expression, options = {}) {
    const angleUnit = options.angleUnit === "RAD" ? "RAD" : "DEG";
    const tokens = tokenize(expression);
    const rpn = toRPN(tokens);
    return evaluateRPN(rpn, angleUnit);
  }

  /**
   * Auto-balance unclosed '(' when evaluating an incomplete user expression.
   */
  function balanceParentheses(expression) {
    let open = 0;
    for (const ch of expression) {
      if (ch === "(") open += 1;
      else if (ch === ")" && open > 0) open -= 1;
    }
    return open > 0 ? expression + ")".repeat(open) : expression;
  }

  return {
    CalculationError,
    normalizeExpression,
    tokenize,
    toRPN,
    evaluate,
    balanceParentheses,
  };
});
