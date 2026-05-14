export const renaperService = {
  validateDni: async (dni, tramite, birthDate) => {
    try {
      const response = await fetch('https://run.mocky.io/v3/9e7826f6-4993-473d-9d78-b99827b58729', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dni, tramite, birthDate })
      });
      const data = await response.json();
      return { valid: data.valid === true, name: data.name || null };
    } catch (error) {
      console.error("Error validando DNI:", error);
      return { valid: false, name: null, error };
    }
  }
};
