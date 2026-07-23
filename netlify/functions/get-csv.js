// Netlify Serverless Function per bypassare il problema CORS di Google Drive
exports.handler = async function(event, context) {
    const defaultId = '1EwEsv8hk6k8md0p-b-EmLvUBvD21lfvm';
    const fileId = event.queryStringParameters?.id || defaultId;
    const driveUrl = `https://drive.google.com/uc?export=download&id=${fileId}`;

    try {
        const response = await fetch(driveUrl);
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
