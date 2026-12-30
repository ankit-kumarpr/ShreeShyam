module.exports = {
    apps: [
        {
            name: "sst-api",
            script: "server.js",
            instances: Number(process.env.WEB_CONCURRENCY) || 2,
            exec_mode: "cluster",
            max_memory_restart: "700M",
            env: {
                NODE_ENV: "production",
            },
        },
    ],
};
