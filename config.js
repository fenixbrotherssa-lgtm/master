// MasterHotel SaaS — servidor central de CasRodsoft (todos los hoteles se conectan aquí;
// cada uno entra con su código de hotel). A diferencia de la versión on-premise, este
// valor NO se cambia por instalación.
// Desarrollo local: definir la variable de entorno MH_SERVIDOR=http://localhost:4100
const CONFIG = {
    ENV: 'production',
    SERVER_ADDRESS: 'masterhotel.casrodsoft.com',
    PORT: 4000, // solo para IP/localhost; con dominio se usa https sin puerto

    getApiUrl() {
        if (process.env.MH_SERVIDOR) return process.env.MH_SERVIDOR.replace(/\/+$/, '') + '/api';
        const isDomain = this.SERVER_ADDRESS.includes('.') && !/[0-9]$/.test(this.SERVER_ADDRESS);
        const protocol = isDomain ? 'https' : 'http';
        const suffix = isDomain ? '' : `:${this.PORT}`;
        return `${protocol}://${this.SERVER_ADDRESS}${suffix}/api`;
    }
};

module.exports = CONFIG;
