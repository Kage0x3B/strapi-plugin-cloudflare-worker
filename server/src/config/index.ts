export interface WorkerInstanceConfig {
    name: string;
    type: 'worker';
    triggerUuid: string;
    branch?: string;
}

export interface PagesInstanceConfig {
    name: string;
    type: 'pages';
    deployHookUrl: string;
}

export type InstanceConfig = WorkerInstanceConfig | PagesInstanceConfig;

export interface PluginConfig {
    accountId?: string;
    apiToken?: string;
    instances: InstanceConfig[];
}

export default {
    default: {
        instances: []
    },
    validator(config: PluginConfig) {
        if (!Array.isArray(config.instances) || config.instances.length === 0) {
            throw new Error('cloudflare-deploy: at least one instance is required');
        }

        const hasWorkerInstances = config.instances.some((inst) => inst.type === 'worker');

        if (hasWorkerInstances) {
            if (!config.accountId) {
                throw new Error('cloudflare-deploy: accountId is required when using worker instances');
            }
            if (!config.apiToken) {
                throw new Error('cloudflare-deploy: apiToken is required when using worker instances');
            }
        }

        for (const instance of config.instances) {
            if (!instance.name) {
                throw new Error('cloudflare-deploy: each instance must have a name');
            }
            if (!instance.type || !['worker', 'pages'].includes(instance.type)) {
                throw new Error('cloudflare-deploy: each instance must have a type of "worker" or "pages"');
            }
            if (instance.type === 'worker' && !instance.triggerUuid) {
                throw new Error('cloudflare-deploy: worker instances must have a triggerUuid');
            }
            if (instance.type === 'pages' && !instance.deployHookUrl) {
                throw new Error('cloudflare-deploy: pages instances must have a deployHookUrl');
            }
        }
    }
};
