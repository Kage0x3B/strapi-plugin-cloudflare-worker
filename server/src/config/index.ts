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
  accountId: string;
  apiToken: string;
  instances: InstanceConfig[];
}

export default {
  default: {
    accountId: '',
    apiToken: '',
    instances: [],
  } as PluginConfig,
  validator(config: PluginConfig) {
    if (!config.accountId) {
      throw new Error('cloudflare-build: accountId is required');
    }
    if (!config.apiToken) {
      throw new Error('cloudflare-build: apiToken is required');
    }
    if (!Array.isArray(config.instances) || config.instances.length === 0) {
      throw new Error('cloudflare-build: at least one instance is required');
    }
    for (const instance of config.instances) {
      if (!instance.name) {
        throw new Error('cloudflare-build: each instance must have a name');
      }
      if (!instance.type || !['worker', 'pages'].includes(instance.type)) {
        throw new Error('cloudflare-build: each instance must have a type of "worker" or "pages"');
      }
      if (instance.type === 'worker' && !instance.triggerUuid) {
        throw new Error('cloudflare-build: worker instances must have a triggerUuid');
      }
      if (instance.type === 'pages' && !instance.deployHookUrl) {
        throw new Error('cloudflare-build: pages instances must have a deployHookUrl');
      }
    }
  },
};
