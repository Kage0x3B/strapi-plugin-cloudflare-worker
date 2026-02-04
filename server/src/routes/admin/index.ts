export default {
  type: 'admin',
  routes: [
    {
      method: 'GET',
      path: '/',
      handler: 'controller.index',
      config: {
        policies: ['admin::isAuthenticatedAdmin'],
      },
    },
    {
      method: 'POST',
      path: '/trigger',
      handler: 'controller.trigger',
      config: {
        policies: ['admin::isAuthenticatedAdmin'],
      },
    },
  ],
};
