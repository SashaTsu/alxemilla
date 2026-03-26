module.exports = {
  root: true,
  env: {
    node: true,
    es2021: true,
  },
  extends: ["google"],
  parserOptions: {
    ecmaVersion: 2021,
    sourceType: "script",
  },
  rules: {
    "linebreak-style": "off",
    "quotes": "off",
    "quote-props": "off",
    "object-curly-spacing": "off",
    "max-len": "off",

    "no-unused-vars": "off",
    "require-jsdoc": "off",
  },
};
