// Netlify Serverless Function per bypassare il problema CORS di Google Fogli / Sheets
exports.handler = async function(event, context) {
    const defaultId = '1RMrxnjeAUikUXmAM8hNcrIaiFHcYgl8UC1pDlMTR_0o';
    const sheetId = event.queryStringParameters?.id || defaultId;
    
    const urlsToTry = [
        `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv`,
        `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv`
    ];

    let csvData = null;

    for (const sheetUrl of urlsToTry) {
        try {
            const response = await fetch(sheetUrl, { redirect: 'follow' });
            if (response.ok) {
                const text = await response.text();
                if (text && !text.includes('<!DOCTYPE html>')) {
                    csvData = text;
                    break;
                }
            }
        } catch (e) {}
    }

    if (csvData) {
        return {
            statusCode: 200,
            headers: {
                "Access-Control-Allow-Origin": "*",
                "Access-Control-Allow-Headers": "Content-Type",
                "Content-Type": "text/csv; charset=utf-8"
            },
            body: csvData
        };
    }

    return {
        statusCode: 500,
        headers: { "Access-Control-Allow-Origin": "*" },
        body: "Impossibile scaricare il file CSV da Google Fogli"
    };
};
