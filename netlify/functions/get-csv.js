// Netlify Serverless Function per bypassare il problema CORS di Google Fogli / Sheets
exports.handler = async function(event, context) {
    const defaultId = '1RMrxnjeAUikUXmAM8hNcrIaiFHcYgl8UC1pDlMTR_0o';
    const sheetId = event.queryStringParameters?.id || defaultId;
    const sheetUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv`;

    try {
        const response = await fetch(sheetUrl, { redirect: 'follow' });
        const data = await response.text();

        return {
            statusCode: 200,
            headers: {
                "Access-Control-Allow-Origin": "*",
                "Access-Control-Allow-Headers": "Content-Type",
                "Content-Type": "text/csv; charset=utf-8"
            },
            body: data
        };
    } catch (error) {
        return {
            statusCode: 500,
            headers: { "Access-Control-Allow-Origin": "*" },
            body: JSON.stringify({ error: error.message })
        };
    }
};
