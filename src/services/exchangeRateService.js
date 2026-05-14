export const exchangeRateService = {
  getDolarBlue: async () => {
    try {
      const response = await fetch('https://dolarapi.com/v1/dolares/blue');
      const data = await response.json();
      return {
        compra: data.compra || 0,
        venta: data.venta || 0,
        fecha: data.fechaActualizacion
      };
    } catch (error) {
      console.error("Error al obtener tipo de cambio:", error);
      return { compra: 1000, venta: 1300, fecha: new Date().toISOString() };
    }
  }
};
