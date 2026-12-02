/**
 * script.js
 * Calculator v2.0 Controller
 * Preserves classic iOS Standard calculator behavior while adding:
 * - Safe parser-based expression & scientific evaluation (via CalculatorEvaluator)
 * - Calculation history with localStorage persistence & clear-history
 * - Dark / Light theme toggle
 * - DEG / RAD angle unit & 2nd-function toggle
 * - Copy-result to clipboard with feedback
 * - Full keyboard navigation & responsive desktop/mobile layout
 */

(function (globalScope) {
  "use strict";

  const Evaluator = globalScope.CalculatorEvaluator;
  const Formatter = globalScope.CalculatorFormatter;
  const Storage = globalScope.CalculatorStorage;

  const FUNCTION_TOKENS = [
    "pow10(",
    "asin(",
    "acos(",
    "atan(",
    "sinh(",
    "cosh(",
    "tanh(",
    "sqrt(",
    "cbrt(",
    "sin(",
    "cos(",
    "tan(",
    "abs(",
    "exp(",
    "log(",
    "ln(",
  ];

  class CalculatorApp {
    constructor() {
      this.appShell = document.getElementById("appShell");
      this.displayElement = document.getElementById("display");
      this.previewElement = document.getElementById("preview");
      this.errorBanner = document.getElementById("errorBanner");
      this.clearBtn = document.getElementById("clearBtn");
      this.operatorButtons = document.querySelectorAll("#standardKeypad .btn-operator[data-op]");

      this.modeToggleBtn = document.getElementById("modeToggleBtn");
      this.modeToggleLabel = document.getElementById("modeToggleLabel");
      this.modeBadge = document.getElementById("modeBadge");
      this.angleToggleBtn = document.getElementById("angleToggleBtn");
      this.themeToggleBtn = document.getElementById("themeToggleBtn");
      this.themeIcon = document.getElementById("themeIcon");
      this.copyResultBtn = document.getElementById("copyResultBtn");
      this.copyBtnText = document.getElementById("copyBtnText");
      this.secondFnBtn = document.getElementById("secondFnBtn");

      this.historyToggleBtn = document.getElementById("historyToggleBtn");
      this.closeHistoryBtn = document.getElementById("closeHistoryBtn");
      this.clearHistoryBtn = document.getElementById("clearHistoryBtn");
      this.historyList = document.getElementById("historyList");
      this.historyEmpty = document.getElementById("historyEmpty");
      this.historyCount = document.getElementById("historyCount");
      this.liveAnnouncement = document.getElementById("liveAnnouncement");

      // Core calculator state (Standard mode + Expression mode)
      this.currentValue = "0";
      this.previousValue = null;
      this.operator = null;
      this.waitingForNextValue = false;
      this.lastOperator = null;
      this.lastOperand = null;

      this.expressionMode = false;
      this.expression = "";
      this.justEvaluated = false;
      this.secondMode = false;

      // Persisted preferences & history
      this.mode = Storage.loadSetting(Storage.KEYS.MODE, "standard", ["standard", "scientific"]);
      this.angleUnit = Storage.loadSetting(Storage.KEYS.ANGLE_UNIT, "DEG", ["DEG", "RAD"]);
      this.theme = Storage.loadSetting(Storage.KEYS.THEME, this.detectDefaultTheme(), ["dark", "light"]);
      this.history = Storage.loadHistory();
      this.copyResetTimer = null;

      this.init();
    }

    detectDefaultTheme() {
      if (typeof window !== "undefined" && window.matchMedia) {
        return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
      }
      return "dark";
    }

    init() {
      this.applyTheme(this.theme, false);
      this.applyMode(this.mode, false);
      this.applyAngleUnit(this.angleUnit, false);
      this.renderHistory();
      this.syncHistoryAria();

      this.setupButtonListeners();
      this.setupToolbarListeners();
      this.setupKeyboardListeners();
      this.setupSwipeGesture();
      window.addEventListener("resize", () => this.handleResize());

      this.updateClock();
      setInterval(() => this.updateClock(), 60000);
      this.updateDisplay();
    }

    updateClock() {
      const timeElement = document.querySelector(".time");
      if (!timeElement) return;
      const now = new Date();
      const hours = now.getHours();
      const minutes = String(now.getMinutes()).padStart(2, "0");
      timeElement.textContent = `${hours % 12 || 12}:${minutes}`;
    }

    setupToolbarListeners() {
      this.modeToggleBtn.addEventListener("click", () => {
        const next = this.mode === "standard" ? "scientific" : "standard";
        this.applyMode(next, true);
      });

      this.angleToggleBtn.addEventListener("click", () => {
        const next = this.angleUnit === "DEG" ? "RAD" : "DEG";
        this.applyAngleUnit(next, true);
      });

      this.themeToggleBtn.addEventListener("click", () => {
        const next = this.theme === "dark" ? "light" : "dark";
        this.applyTheme(next, true);
      });

      this.copyResultBtn.addEventListener("click", () => {
        this.copyResult();
      });

      this.historyToggleBtn.addEventListener("click", () => {
        this.toggleHistoryPanel();
      });

      this.closeHistoryBtn.addEventListener("click", () => {
        this.closeMobileHistory(true);
      });

      this.clearHistoryBtn.addEventListener("click", () => {
        this.history = Storage.clearHistory();
        this.renderHistory();
        this.announce("Calculation history cleared");
      });

      this.historyList.addEventListener("click", (e) => {
        const itemBtn = e.target.closest(".history-item");
        if (!itemBtn) return;
        const raw = itemBtn.dataset.result;
        if (!raw || raw === "Error") return;
        this.loadValueFromHistory(raw, itemBtn.dataset.expression || "");
      });
    }

    setupButtonListeners() {
      document.getElementById("standardKeypad").addEventListener("click", (e) => {
        const btn = e.target.closest("button");
        if (!btn) return;
        this.handleStandardButton(btn);
      });

      document.getElementById("scientificKeypad").addEventListener("click", (e) => {
        const btn = e.target.closest("button");
        if (!btn) return;
        this.handleScientificButton(btn);
      });
    }

    handleStandardButton(btn) {
      const digit = btn.dataset.digit;
      const action = btn.dataset.action;
      const op = btn.dataset.op;

      if (digit !== undefined) {
        this.inputDigit(digit);
      } else if (action === "decimal") {
        this.inputDecimal();
      } else if (action === "clear") {
        this.handleClear();
      } else if (action === "negate") {
        this.toggleSign();
      } else if (action === "percent") {
        this.applyPercent();
      } else if (action === "operator") {
        this.handleOperator(op, btn);
      } else if (action === "calculate") {
        this.calculate();
      }
    }

    handleScientificButton(btn) {
      const action = btn.dataset.action;

      if (action === "second") {
        this.toggleSecondMode();
        return;
      }

      this.ensureExpressionMode();

      if (action === "paren") {
        this.insertParen(btn.dataset.value);
      } else if (action === "pow") {
        this.insertBinaryExpressionOp("^");
      } else if (action === "factorial") {
        this.insertFactorial();
      } else if (action === "sci-fn") {
        const fnName = this.secondMode ? btn.dataset.altFn : btn.dataset.fn;
        this.insertFunction(fnName);
      } else if (action === "power-fixed") {
        const exp = this.secondMode ? btn.dataset.altExp : btn.dataset.exp;
        this.insertFixedPower(exp);
      } else if (action === "reciprocal") {
        this.insertReciprocal();
      } else if (action === "const") {
        this.insertConstant(btn.dataset.value);
      } else if (action === "ee") {
        this.insertScientificExponent();
      } else if (action === "backspace") {
        this.deleteLastDigit();
      }
    }

    setupKeyboardListeners() {
      window.addEventListener("keydown", (e) => {
        const key = e.key;

        if ((e.ctrlKey || e.metaKey) && key.toLowerCase() === "c") {
          const selection = window.getSelection ? window.getSelection().toString() : "";
          if (!selection) {
            e.preventDefault();
            this.copyResult();
          }
          return;
        }

        if (e.ctrlKey || e.metaKey || e.altKey) return;

        if (key === "Escape") {
          if (this.appShell.classList.contains("history-open-mobile")) {
            this.closeMobileHistory(true);
            return;
          }
          this.handleClear(true);
          return;
        }

        if (key === "Enter") {
          const target = e.target;
          const isInteractiveControl =
            target &&
            typeof target.closest === "function" &&
            target.closest("button, a, input, [role='button']");
          const isFocusVisible =
            target &&
            typeof target.matches === "function" &&
            target.matches(":focus-visible");
          const isNonKeypadControl =
            isInteractiveControl && !target.closest("#standardKeypad, #scientificKeypad");

          if (isNonKeypadControl || isFocusVisible) {
            return;
          }
          e.preventDefault();
          this.calculate();
          return;
        }

        if (key >= "0" && key <= "9") {
          this.inputDigit(key);
        } else if (key === ".") {
          this.inputDecimal();
        } else if (key === "+" || key === "-") {
          const btn = document.querySelector(`#standardKeypad .btn-operator[data-op="${key}"]`);
          this.handleOperator(key, btn);
        } else if (key === "*") {
          const btn = document.querySelector(`#standardKeypad .btn-operator[data-op="×"]`);
          this.handleOperator("×", btn);
        } else if (key === "/") {
          e.preventDefault();
          const btn = document.querySelector(`#standardKeypad .btn-operator[data-op="÷"]`);
          this.handleOperator("÷", btn);
        } else if (key === "^") {
          this.ensureExpressionMode();
          this.insertBinaryExpressionOp("^");
        } else if (key === "(" || key === ")") {
          this.ensureExpressionMode();
          this.insertParen(key);
        } else if (key === "!") {
          this.ensureExpressionMode();
          this.insertFactorial();
        } else if (key === "%") {
          this.applyPercent();
        } else if (key === "=") {
          e.preventDefault();
          this.calculate();
        } else if (key === "Backspace") {
          e.preventDefault();
          this.deleteLastDigit();
        } else if (key === "Delete") {
          this.handleClear(false);
        } else if (key.toLowerCase() === "t") {
          this.applyTheme(this.theme === "dark" ? "light" : "dark", true);
        } else if (key.toLowerCase() === "h") {
          this.toggleHistoryPanel();
        } else if (key.toLowerCase() === "m") {
          this.applyMode(this.mode === "standard" ? "scientific" : "standard", true);
        } else if (key.toLowerCase() === "d" && this.mode === "scientific") {
          this.applyAngleUnit(this.angleUnit === "DEG" ? "RAD" : "DEG", true);
        }
      });
    }

    setupSwipeGesture() {
      const displayContainer = document.querySelector(".display-container");
      if (!displayContainer) return;
      let touchStartX = 0;

      displayContainer.addEventListener(
        "touchstart",
        (e) => {
          touchStartX = e.touches[0].clientX;
        },
        { passive: true }
      );

      displayContainer.addEventListener("touchend", (e) => {
        const touchEndX = e.changedTouches[0].clientX;
        const diffX = touchEndX - touchStartX;
        if (Math.abs(diffX) > 30) {
          this.deleteLastDigit();
        }
      });
    }

    /* ---------------------------------------------------------------------- */
    /* Mode / Theme / History Controls                                        */
    /* ---------------------------------------------------------------------- */

    applyTheme(theme, persist) {
      this.theme = theme === "light" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", this.theme);
      this.themeIcon.textContent = this.theme === "dark" ? "☀️" : "🌙";
      this.themeToggleBtn.setAttribute("aria-pressed", String(this.theme === "light"));
      this.themeToggleBtn.setAttribute(
        "aria-label",
        this.theme === "dark" ? "Switch to light theme" : "Switch to dark theme"
      );
      if (persist) Storage.saveSetting(Storage.KEYS.THEME, this.theme);
    }

    applyMode(mode, persist) {
      this.mode = mode === "scientific" ? "scientific" : "standard";
      this.appShell.setAttribute("data-mode", this.mode);
      const isSci = this.mode === "scientific";
      this.modeToggleBtn.setAttribute("aria-pressed", String(isSci));
      this.modeToggleBtn.classList.toggle("active-toggle", isSci);
      this.modeToggleLabel.textContent = isSci ? "Basic" : "Sci";
      this.angleToggleBtn.classList.toggle("hidden", !isSci);

      if (!isSci && this.expressionMode) {
        let resolvedValue = "0";
        if (this.justEvaluated && this.currentValue !== "Error") {
          resolvedValue = this.currentValue;
        } else if (this.expression) {
          try {
            const balanced = Evaluator.balanceParentheses(this.expression);
            const raw = Evaluator.evaluate(balanced, { angleUnit: this.angleUnit });
            const rounded = Formatter.roundAccurately(raw);
            if (rounded !== "Error") resolvedValue = String(rounded);
          } catch (_) {
            resolvedValue = "0";
          }
        }
        this.expressionMode = false;
        this.expression = "";
        this.previousValue = null;
        this.operator = null;
        this.waitingForNextValue = false;
        this.justEvaluated = resolvedValue !== "0";
        this.currentValue = resolvedValue;
        this.clearBtn.textContent = "AC";
        this.previewElement.textContent = "";
        this.clearError();
        this.updateDisplay();
      }

      this.updateModeBadge();
      if (persist) Storage.saveSetting(Storage.KEYS.MODE, this.mode);
    }

    applyAngleUnit(unit, persist) {
      this.angleUnit = unit === "RAD" ? "RAD" : "DEG";
      this.angleToggleBtn.textContent = this.angleUnit;
      this.updateModeBadge();
      if (this.expressionMode && this.expression && !this.justEvaluated) {
        this.updateExpressionLivePreview();
      }
      if (persist) Storage.saveSetting(Storage.KEYS.ANGLE_UNIT, this.angleUnit);
    }

    updateModeBadge() {
      this.modeBadge.textContent =
        this.mode === "scientific" ? `Scientific · ${this.angleUnit}` : "Standard";
    }

    toggleSecondMode() {
      this.secondMode = !this.secondMode;
      this.secondFnBtn.classList.toggle("active-second", this.secondMode);
      this.secondFnBtn.setAttribute("aria-pressed", String(this.secondMode));

      document.querySelectorAll("#scientificKeypad [data-alt-label]").forEach((btn) => {
        btn.textContent = this.secondMode ? btn.dataset.altLabel : btn.dataset.label;
      });
    }

    syncHistoryAria() {
      const isMobile = window.innerWidth <= 860;
      const expanded = isMobile
        ? this.appShell.classList.contains("history-open-mobile")
        : !this.appShell.classList.contains("history-collapsed");
      this.historyToggleBtn.setAttribute("aria-expanded", String(expanded));
    }

    handleResize() {
      if (window.innerWidth > 860) {
        this.appShell.classList.remove("history-open-mobile");
      }
      this.syncHistoryAria();
    }

    closeMobileHistory(restoreFocus = false) {
      this.appShell.classList.remove("history-open-mobile");
      this.syncHistoryAria();
      if (restoreFocus) {
        this.historyToggleBtn.focus();
      }
    }

    toggleHistoryPanel() {
      const isMobile = window.innerWidth <= 860;
      if (isMobile) {
        const opened = this.appShell.classList.toggle("history-open-mobile");
        this.syncHistoryAria();
        if (opened) {
          this.closeHistoryBtn.focus();
        }
      } else {
        this.appShell.classList.toggle("history-collapsed");
        this.syncHistoryAria();
      }
    }

    renderHistory() {
      this.historyList.textContent = "";
      const count = this.history.length;
      this.historyCount.textContent = `${count} ${count === 1 ? "calculation" : "calculations"}`;
      this.clearHistoryBtn.disabled = count === 0;
      this.historyEmpty.classList.toggle("hidden", count > 0);

      if (count === 0) {
        return;
      }

      for (const item of this.history) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "history-item";
        btn.setAttribute("role", "listitem");
        btn.dataset.result = item.rawResult || item.result;
        btn.dataset.expression = item.expression;

        const exprEl = document.createElement("span");
        exprEl.className = "history-item-expr";
        exprEl.textContent = `${item.expression} =`;

        const resEl = document.createElement("span");
        resEl.className = "history-item-res";
        resEl.textContent = item.result;

        btn.appendChild(exprEl);
        btn.appendChild(resEl);
        this.historyList.appendChild(btn);
      }
    }

    recordHistory(expressionText, rawResult) {
      const formattedResult = Formatter.formatNumber(String(rawResult));
      if (formattedResult === "Error") return;
      this.history = Storage.addHistoryEntry(this.history, {
        expression: expressionText,
        result: formattedResult,
        rawResult: String(rawResult),
      });
      this.renderHistory();
    }

    loadValueFromHistory(rawValue, expressionText) {
      this.clearError();
      this.clearActiveOperatorHighlight();
      this.expressionMode = false;
      this.expression = "";
      this.previousValue = null;
      this.operator = null;
      this.lastOperator = null;
      this.lastOperand = null;
      this.waitingForNextValue = false;
      this.justEvaluated = true;
      this.currentValue = String(rawValue);
      this.previewElement.textContent = expressionText ? `${expressionText} =` : "";
      this.clearBtn.textContent = "AC";
      this.updateDisplay();

      if (window.innerWidth <= 860) {
        this.closeMobileHistory(true);
      }
    }

    /* ---------------------------------------------------------------------- */
    /* Standard + Expression Input Logic                                      */
    /* ---------------------------------------------------------------------- */

    ensureExpressionMode() {
      if (this.expressionMode) return;
      this.expressionMode = true;
      this.clearActiveOperatorHighlight();

      if (this.currentValue === "Error") {
        this.expression = "";
        this.currentValue = "0";
      } else if (this.previousValue !== null && this.operator) {
        this.expression = this.waitingForNextValue
          ? `${this.previousValue}${this.operator}`
          : `${this.previousValue}${this.operator}${this.currentValue}`;
      } else if (this.currentValue !== "0") {
        this.expression = this.currentValue;
      } else {
        this.expression = "";
      }

      this.previousValue = null;
      this.operator = null;
      this.waitingForNextValue = false;
    }

    clearError() {
      this.errorBanner.textContent = "";
    }

    showError(message) {
      this.currentValue = "Error";
      this.errorBanner.textContent = message || "Invalid expression";
      this.displayElement.textContent = "Error";
      this.displayElement.style.fontSize = "52px";
      this.announce(message || "Calculation error");
    }

    inputDigit(digit) {
      this.clearError();
      this.clearActiveOperatorHighlight();

      if (this.expressionMode) {
        if (this.justEvaluated) {
          this.expression = digit;
          this.justEvaluated = false;
        } else if (this.expression === "0") {
          this.expression = digit;
        } else if (/[πe)!]$/.test(this.expression)) {
          this.expression += `×${digit}`;
        } else {
          this.expression += digit;
        }
        this.clearBtn.textContent = "C";
        this.updateExpressionLivePreview();
        return;
      }

      if (this.waitingForNextValue || this.currentValue === "Error" || this.justEvaluated) {
        this.currentValue = digit;
        this.waitingForNextValue = false;
        this.justEvaluated = false;
      } else {
        const digitsOnly = this.currentValue.replace(/[^0-9]/g, "");
        if (digitsOnly.length >= 12) return;
        this.currentValue = this.currentValue === "0" ? digit : this.currentValue + digit;
      }

      this.clearBtn.textContent = "C";
      this.updateDisplay();
    }

    inputDecimal() {
      this.clearError();
      this.clearActiveOperatorHighlight();

      if (this.expressionMode) {
        if (this.justEvaluated || !this.expression) {
          this.expression = "0.";
          this.justEvaluated = false;
        } else {
          const lastNumberMatch = this.expression.match(/(\d+\.?\d*|\.\d+)$/);
          if (lastNumberMatch && lastNumberMatch[0].includes(".")) return;
          const lastChar = this.expression.slice(-1);
          this.expression += /[0-9]/.test(lastChar) ? "." : "0.";
        }
        this.clearBtn.textContent = "C";
        this.updateExpressionLivePreview();
        return;
      }

      if (this.waitingForNextValue || this.currentValue === "Error" || this.justEvaluated) {
        this.currentValue = "0.";
        this.waitingForNextValue = false;
        this.justEvaluated = false;
      } else if (!this.currentValue.includes(".")) {
        this.currentValue += ".";
      }

      this.clearBtn.textContent = "C";
      this.updateDisplay();
    }

    handleOperator(nextOperator, buttonElement) {
      if (this.currentValue === "Error" && !this.expressionMode) {
        return;
      }

      this.clearError();

      if (this.expressionMode) {
        this.insertBinaryExpressionOp(nextOperator);
        return;
      }

      const inputValue = parseFloat(this.currentValue);
      if (Number.isNaN(inputValue)) return;

      this.clearActiveOperatorHighlight();
      if (buttonElement) {
        buttonElement.classList.add("active-operator");
      }

      if (this.operator && this.waitingForNextValue) {
        this.operator = nextOperator;
        this.updatePreview();
        return;
      }

      if (this.previousValue === null) {
        this.previousValue = inputValue;
      } else if (this.operator) {
        try {
          const raw = Evaluator.evaluate(`${this.previousValue} ${this.operator} ${inputValue}`, {
            angleUnit: this.angleUnit,
          });
          const rounded = Formatter.roundAccurately(raw);
          if (rounded === "Error") {
            this.showError("Result out of range");
            this.previousValue = null;
            this.operator = null;
            return;
          }
          this.currentValue = String(rounded);
          this.previousValue = rounded;
          this.updateDisplay();
        } catch (err) {
          this.previousValue = null;
          this.operator = null;
          this.waitingForNextValue = true;
          this.showError(err.message);
          return;
        }
      }

      this.waitingForNextValue = true;
      this.justEvaluated = false;
      this.operator = nextOperator;
      this.updatePreview();
    }

    insertBinaryExpressionOp(op) {
      this.clearError();
      if (this.justEvaluated) {
        this.expression = this.currentValue === "Error" ? "" : this.currentValue;
        this.justEvaluated = false;
      }

      if (!this.expression) {
        if (op === "-") {
          this.expression = "-";
          this.clearBtn.textContent = "C";
          this.updateExpressionLivePreview();
        }
        return;
      }

      const lastChar = this.expression.slice(-1);
      if ("+-×÷*/^%".includes(lastChar)) {
        if (op === "-" && lastChar !== "-" && lastChar !== "+") {
          this.expression += op;
        } else {
          this.expression = this.expression.slice(0, -1) + op;
        }
      } else if (lastChar !== "(" || op === "-") {
        this.expression += op;
      }

      this.clearBtn.textContent = "C";
      this.updateExpressionLivePreview();
    }

    insertParen(paren) {
      this.clearError();
      if (this.justEvaluated) {
        this.expression = paren === "(" ? "(" : "";
        this.justEvaluated = false;
      } else {
        this.expression += paren;
      }
      this.clearBtn.textContent = "C";
      this.updateExpressionLivePreview();
    }

    insertFunction(fnName) {
      this.clearError();
      if (!fnName) return;
      if (this.justEvaluated) {
        if (this.currentValue !== "Error" && this.currentValue !== "0") {
          this.expression = `${fnName}(${this.currentValue})`;
        } else {
          this.expression = `${fnName}(`;
        }
        this.justEvaluated = false;
      } else if (!this.expression && this.currentValue !== "0") {
        this.expression = `${fnName}(${this.currentValue})`;
      } else {
        this.expression += `${fnName}(`;
      }
      this.clearBtn.textContent = "C";
      this.updateExpressionLivePreview();
    }

    insertFixedPower(exp) {
      this.clearError();
      if (this.justEvaluated && this.currentValue !== "Error") {
        this.expression = `(${this.currentValue})^${exp}`;
        this.justEvaluated = false;
      } else if (!this.expression) {
        this.expression = `0^${exp}`;
      } else {
        const lastChar = this.expression.slice(-1);
        if (/[0-9)πe!]/.test(lastChar)) {
          this.expression += `^${exp}`;
        }
      }
      this.clearBtn.textContent = "C";
      this.updateExpressionLivePreview();
    }

    insertReciprocal() {
      this.clearError();
      if (this.justEvaluated && this.currentValue !== "Error") {
        this.expression = `1/(${this.currentValue})`;
        this.justEvaluated = false;
      } else if (!this.expression) {
        this.expression = "1/(";
      } else {
        const trailingOperand = this.expression.match(
          /(\(-?\d+\.?\d*(?:[eE][+-]?\d+)?\)|(?<![0-9.])\d+\.?\d*(?:[eE][+-]?\d+)?|[πe])$/
        );
        if (trailingOperand) {
          const operand = trailingOperand[0];
          const prefix = this.expression.slice(0, -operand.length);
          const inner = operand.startsWith("(") && operand.endsWith(")") ? operand.slice(1, -1) : operand;
          this.expression = `${prefix}1/(${inner})`;
        } else if (/[+\-×÷*/^(]$/.test(this.expression)) {
          this.expression += "1/(";
        } else {
          this.expression = `1/(${this.expression})`;
        }
      }
      this.clearBtn.textContent = "C";
      this.updateExpressionLivePreview();
    }

    insertFactorial() {
      this.clearError();
      if (this.justEvaluated && this.currentValue !== "Error") {
        this.expression = `${this.currentValue}!`;
        this.justEvaluated = false;
      } else if (this.expression && /[0-9)]$/.test(this.expression)) {
        this.expression += "!";
      }
      this.clearBtn.textContent = "C";
      this.updateExpressionLivePreview();
    }

    insertConstant(symbol) {
      this.clearError();
      if (this.justEvaluated || !this.expression) {
        this.expression = symbol;
        this.justEvaluated = false;
      } else if (/[0-9.)πe!]$/.test(this.expression)) {
        this.expression += `×${symbol}`;
      } else {
        this.expression += symbol;
      }
      this.clearBtn.textContent = "C";
      this.updateExpressionLivePreview();
    }

    insertScientificExponent() {
      this.clearError();
      if (this.justEvaluated && this.currentValue !== "Error") {
        if (/[eE]/.test(this.currentValue)) return;
        this.expression = `${this.currentValue}E`;
        this.justEvaluated = false;
      } else if (/\d(?:\.\d*)?[eE][+-]?\d*$/.test(this.expression)) {
        return;
      } else if (this.expression && /[0-9]$/.test(this.expression)) {
        this.expression += "E";
      } else {
        this.expression += "1E";
      }
      this.clearBtn.textContent = "C";
      this.updateExpressionLivePreview();
    }

    updateExpressionLivePreview() {
      const displayExpr = Formatter.formatExpressionForDisplay(this.expression);
      this.previewElement.textContent = displayExpr;

      if (!this.expression) {
        this.currentValue = "0";
        this.updateDisplay();
        return;
      }

      try {
        const balanced = Evaluator.balanceParentheses(this.expression);
        const raw = Evaluator.evaluate(balanced, { angleUnit: this.angleUnit });
        const rounded = Formatter.roundAccurately(raw);
        if (rounded !== "Error") {
          this.currentValue = String(rounded);
          this.updateDisplay();
          return;
        }
      } catch (_) {
        // Incomplete expressions while typing shouldn't show errors prematurely
      }

      this.displayElement.textContent = displayExpr || "0";
      this.scaleDisplayFont(this.displayElement.textContent.length);
    }

    calculate() {
      this.clearActiveOperatorHighlight();
      this.clearError();

      if (this.expressionMode) {
        if (!this.expression) return;
        const wasJustEvaluated = this.justEvaluated;
        const balanced = Evaluator.balanceParentheses(this.expression);
        const displayExpr = Formatter.formatExpressionForDisplay(balanced);
        try {
          const raw = Evaluator.evaluate(balanced, { angleUnit: this.angleUnit });
          const rounded = Formatter.roundAccurately(raw);
          if (rounded === "Error") {
            this.showError("Result out of range");
            return;
          }
          this.previewElement.textContent = `${displayExpr} =`;
          this.currentValue = String(rounded);
          this.justEvaluated = true;
          this.expression = String(rounded);
          this.clearBtn.textContent = "AC";
          this.updateDisplay();
          if (!wasJustEvaluated) {
            this.recordHistory(displayExpr, rounded);
          }
        } catch (err) {
          this.previewElement.textContent = displayExpr;
          this.showError(err.message);
        }
        return;
      }

      if (this.currentValue === "Error") return;
      const inputValue = parseFloat(this.currentValue);
      if (Number.isNaN(inputValue)) return;

      if (this.operator && this.previousValue !== null) {
        const currentOp = this.operator;
        const exprText = `${Formatter.formatNumber(String(this.previousValue))} ${currentOp} ${Formatter.formatNumber(String(inputValue))}`;

        try {
          const raw = Evaluator.evaluate(`${this.previousValue} ${currentOp} ${inputValue}`, {
            angleUnit: this.angleUnit,
          });
          const rounded = Formatter.roundAccurately(raw);
          if (rounded === "Error") {
            this.showError("Result out of range");
            this.previousValue = null;
            this.operator = null;
            return;
          }
          this.lastOperand = inputValue;
          this.lastOperator = currentOp;
          this.currentValue = String(rounded);
          this.previousValue = null;
          this.operator = null;
          this.waitingForNextValue = true;
          this.justEvaluated = true;
          this.clearBtn.textContent = "AC";
          this.previewElement.textContent = `${exprText} =`;
          this.updateDisplay();
          this.recordHistory(exprText, rounded);
        } catch (err) {
          this.previousValue = null;
          this.operator = null;
          this.waitingForNextValue = true;
          this.clearBtn.textContent = "AC";
          this.previewElement.textContent = exprText;
          this.showError(err.message);
        }
      } else if (this.lastOperator && this.lastOperand !== null) {
        const exprText = `${Formatter.formatNumber(String(inputValue))} ${this.lastOperator} ${Formatter.formatNumber(String(this.lastOperand))}`;
        try {
          const raw = Evaluator.evaluate(`${inputValue} ${this.lastOperator} ${this.lastOperand}`, {
            angleUnit: this.angleUnit,
          });
          const rounded = Formatter.roundAccurately(raw);
          if (rounded === "Error") {
            this.showError("Result out of range");
            return;
          }
          this.currentValue = String(rounded);
          this.waitingForNextValue = true;
          this.justEvaluated = true;
          this.clearBtn.textContent = "AC";
          this.previewElement.textContent = `${exprText} =`;
          this.updateDisplay();
          this.recordHistory(exprText, rounded);
        } catch (err) {
          this.showError(err.message);
        }
      }
    }

    applyPercent() {
      this.clearError();
      if (this.expressionMode && this.expression && !this.justEvaluated) {
        const hasBinaryOperator = /[0-9)πe!]\s*[+\-×÷*/^]/.test(this.expression);
        if (hasBinaryOperator && /[0-9)πe!]$/.test(this.expression)) {
          this.insertBinaryExpressionOp("%");
          return;
        }
      }

      if (this.currentValue === "Error") return;
      const value = parseFloat(this.currentValue);
      if (Number.isNaN(value)) return;
      const rounded = Formatter.roundAccurately(value / 100);
      this.currentValue = String(rounded);
      this.waitingForNextValue = false;
      if (this.expressionMode) {
        this.expression = String(rounded);
        this.previewElement.textContent = this.expression;
      }
      this.updateDisplay();
    }

    toggleSign() {
      this.clearError();
      if (this.currentValue === "Error") return;

      if (this.expressionMode && !this.justEvaluated && this.expression) {
        const wrappedMatch = this.expression.match(
          /(\(-(\d+\.?\d*(?:[eE][+-]?\d+)?)\))$/
        );
        if (wrappedMatch) {
          const prefix = this.expression.slice(0, -wrappedMatch[0].length);
          this.expression = prefix + wrappedMatch[2];
          this.updateExpressionLivePreview();
          return;
        }

        const leadingNegMatch = this.expression.match(/^-(\d+\.?\d*(?:[eE][+-]?\d+)?)$/);
        if (leadingNegMatch) {
          this.expression = leadingNegMatch[1];
          this.updateExpressionLivePreview();
          return;
        }

        const plainMatch = this.expression.match(
          /(^|[+\-×÷*/^(])(\d+\.?\d*(?:[eE][+-]?\d+)?)$/
        );
        if (plainMatch) {
          const boundary = plainMatch[1];
          const num = plainMatch[2];
          const prefix = this.expression.slice(0, -(boundary.length + num.length));
          this.expression =
            boundary === "" ? `-${num}` : `${prefix}${boundary}(-${num})`;
          this.updateExpressionLivePreview();
          return;
        }
      }

      if (this.currentValue === "0") return;
      this.currentValue = this.currentValue.startsWith("-")
        ? this.currentValue.slice(1)
        : "-" + this.currentValue;
      this.waitingForNextValue = false;
      if (this.expressionMode) {
        this.expression = this.currentValue;
        this.previewElement.textContent = this.expression;
      }
      this.updateDisplay();
    }

    handleClear(forceAll = false) {
      this.clearError();

      if (!forceAll && this.clearBtn.textContent === "C" && !this.expressionMode) {
        this.currentValue = "0";
        this.clearBtn.textContent = "AC";
        if (this.operator && this.previousValue !== null) {
          this.clearActiveOperatorHighlight();
          const activeBtn = document.querySelector(
            `#standardKeypad .btn-operator[data-op="${this.operator}"]`
          );
          if (activeBtn) activeBtn.classList.add("active-operator");
        }
        this.updateDisplay();
        return;
      }

      this.clearActiveOperatorHighlight();
      this.currentValue = "0";
      this.previousValue = null;
      this.operator = null;
      this.waitingForNextValue = false;
      this.lastOperator = null;
      this.lastOperand = null;
      this.expressionMode = false;
      this.expression = "";
      this.justEvaluated = false;
      this.clearBtn.textContent = "AC";
      this.previewElement.textContent = "";
      this.updateDisplay();
    }

    deleteLastDigit() {
      this.clearError();

      if (this.expressionMode) {
        if (this.justEvaluated) {
          this.handleClear(true);
          return;
        }
        if (!this.expression) return;

        const fnMatch = FUNCTION_TOKENS.find((fn) => this.expression.endsWith(fn));
        if (fnMatch) {
          this.expression = this.expression.slice(0, -fnMatch.length);
        } else {
          this.expression = this.expression.slice(0, -1);
        }

        if (!this.expression) {
          this.clearBtn.textContent = "AC";
        }
        this.updateExpressionLivePreview();
        return;
      }

      if (this.waitingForNextValue || this.currentValue === "Error") return;

      if (this.currentValue.length > 1) {
        this.currentValue = this.currentValue.slice(0, -1);
        if (this.currentValue === "-") this.currentValue = "0";
      } else {
        this.currentValue = "0";
        this.clearBtn.textContent = "AC";
      }
      this.updateDisplay();
    }

    clearActiveOperatorHighlight() {
      this.operatorButtons.forEach((btn) => btn.classList.remove("active-operator"));
    }

    updatePreview() {
      if (this.previousValue !== null && this.operator) {
        this.previewElement.textContent = `${Formatter.formatNumber(String(this.previousValue))} ${this.operator}`;
      } else {
        this.previewElement.textContent = "";
      }
    }

    updateDisplay() {
      const formatted =
        this.currentValue === "Error"
          ? "Error"
          : Formatter.formatNumber(this.currentValue);

      this.displayElement.textContent = formatted;
      this.scaleDisplayFont(formatted.length);
      this.displayElement.scrollLeft = this.displayElement.scrollWidth;
    }

    scaleDisplayFont(len) {
      if (len <= 6) {
        this.displayElement.style.fontSize = "64px";
      } else if (len <= 8) {
        this.displayElement.style.fontSize = "50px";
      } else if (len <= 10) {
        this.displayElement.style.fontSize = "40px";
      } else if (len <= 13) {
        this.displayElement.style.fontSize = "32px";
      } else {
        this.displayElement.style.fontSize = "25px";
      }
    }

    async copyResult() {
      if (this.currentValue === "Error") {
        this.setCopyFeedback("Error", false);
        return;
      }
      const valueToCopy = String(this.currentValue);
      let copied = false;

      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(valueToCopy);
          copied = true;
        }
      } catch (_) {
        copied = false;
      }

      if (!copied) {
        try {
          const area = document.createElement("textarea");
          area.value = valueToCopy;
          area.setAttribute("readonly", "");
          area.style.position = "fixed";
          area.style.opacity = "0";
          document.body.appendChild(area);
          area.select();
          copied = document.execCommand("copy");
          document.body.removeChild(area);
        } catch (_) {
          copied = false;
        }
      }

      if (copied) {
        this.setCopyFeedback("Copied!", true);
        this.announce(`Copied ${valueToCopy} to clipboard`);
      } else {
        this.setCopyFeedback("Failed", false);
      }
    }

    setCopyFeedback(label, isSuccess) {
      if (this.copyResetTimer) clearTimeout(this.copyResetTimer);
      this.copyBtnText.textContent = label;
      this.copyResultBtn.classList.toggle("copied", isSuccess);
      this.copyResetTimer = setTimeout(() => {
        this.copyBtnText.textContent = "Copy";
        this.copyResultBtn.classList.remove("copied");
      }, 1800);
    }

    announce(message) {
      if (this.liveAnnouncement) {
        this.liveAnnouncement.textContent = message;
      }
    }
  }

  globalScope.CalculatorApp = CalculatorApp;
  globalScope.IOSCalculator = CalculatorApp;

  if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", () => {
      new CalculatorApp();
    });
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
