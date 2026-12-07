// reference values are a list, or a single identifier (or null) with `constraints.maxItems: 1`
export default value => {
	if (Array.isArray(value)) {
		return value;
	}

	return value ? [value] : [];
};
