/**
 * js/formatter.js
 * Number rounding, thousands-separator formatting, and expression display helpers.
 */

(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory();
  } else {
    root.CalculatorFormatter = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function roundAccurately(num) {
    if (typeof num !== "number" || Number.isNaN(num) || !Number.isFinite(num)) {
      return "Error";
    }
    const snapped = Math.abs(num) < 1e-12 ? 0 : num;
    const rounded = parseFloat(snapped.toPrecision(12));
    return Object.is(rounded, -0) ? 0 : rounded;
  }

  function formatNumber(valueStr) {
    if (valueStr === null || valueStr === undefined) return "0";
    const str = String(valueStr);
    if (str === "Error" || str === "NaN" || str === "Infinity" || str === "-Infinity") {
      return "Error";
    }

    // Preserve active typing states like "-" or "-0."
    if (str === "-") return "-";
    if (Number.isNaN(Number(str))) return "Error";

    // Scientific notation (e.g. 1.23e+15 or 4.5e-8)
    if (/[eE]/.test(str)) {
      const num = Number(str);
      if (!Number.isFinite(num)) return "Error";
      return num.toExponential(6).replace(/\.?0+(e[+-]\d+)$/i, "$1");
    }

    const numVal = Number(str);
    // Switch very large/small values without explicit 'e' to compact exponential form
    if (str.replace(/[^0-9]/g, "").length > 12 && !str.endsWith(".")) {
      if (Math.abs(numVal) >= 1e12 || (numVal !== 0 && Math.abs(numVal) < 1e-9)) {
        return numVal.toExponential(6).replace(/\.?0+(e[+-]\d+)$/i, "$1");
      }
    }

    const parts = str.split(".");
    let integerPart = parts[0];
    const decimalPart = parts.length > 1 ? "." + parts[1] : "";

    const isNegative = integerPart.startsWith("-");
    if (isNegative) integerPart = integerPart.slice(1);

    const formattedInteger = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return (isNegative ? "-" : "") + formattedInteger + decimalPart;
  }

  function formatExpressionForDisplay(expr) {
    return String(expr || "")
      .replace(/\*/g, "×")
      .replace(/\//g, "÷")
      .replace(/\bsqrt\(/g, "√(")
      .replace(/\bpi\b/gi, "π");
  }

  return {
    roundAccurately,
    formatNumber,
    formatExpressionForDisplay,
  };
});
