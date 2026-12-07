// whether no further item can be added; a single reference is never full, as picking replaces its value
export default (value, maxItems) => maxItems > 1 && value.length >= maxItems;
