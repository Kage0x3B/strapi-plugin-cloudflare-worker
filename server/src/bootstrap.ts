export interface Strapi {
  admin?: {
    services: {
      permission: {
        actionProvider: {
          registerMany: (actions: Array<{
            section: string;
            displayName: string;
            uid: string;
            pluginName: string;
          }>) => Promise<void>;
        };
      };
    };
  };
}

const bootstrap = async ({ strapi }: { strapi: Strapi }) => {
  const actions = [
    {
      section: 'plugins',
      displayName: 'Trigger Cloudflare Build deployment',
      uid: 'trigger',
      pluginName: 'cloudflare-build',
    },
  ];

  await strapi.admin?.services.permission.actionProvider.registerMany(actions);
};

export default bootstrap;
