import fs from 'fs';
import path from 'path';

const swaggerDoc = {
  openapi: '3.0.0',
  info: {
    title: 'Myanmar Lottery API',
    version: '1.0.0',
    description: 'Production-grade 2D/3D lottery backend API',
  },
  servers: [
    {
      url: 'http://localhost:4000',
      description: 'Development server',
    },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
    schemas: {
      ApiSuccess: {
        type: 'object',
        properties: {
          status: { type: 'string', enum: ['success'] },
          code: { type: 'integer' },
          message: { type: 'string' },
          data: {},
        },
      },
      ApiError: {
        type: 'object',
        properties: {
          status: { type: 'string', enum: ['error'] },
          code: { type: 'integer' },
          message: { type: 'string' },
          requestId: { type: 'string' },
        },
      },
      User: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          email: { type: 'string', nullable: true },
          phone: { type: 'string', nullable: true },
          name: { type: 'string' },
          role: { type: 'string', enum: ['USER', 'ADMIN'] },
        },
      },
      Draw: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          date: { type: 'string', format: 'date' },
          session: { type: 'string', enum: ['MORNING', 'AFTERNOON'] },
          twoD: { type: 'string', nullable: true },
          threeD: { type: 'string', nullable: true },
          publishedAt: { type: 'string', format: 'date-time', nullable: true },
          source: { type: 'string', nullable: true },
        },
      },
      BetItem: {
        type: 'object',
        properties: {
          number: { type: 'string', pattern: '^[0-9]{2}' },
          amount: { type: 'integer', minimum: 100, maximum: 1000000 },
        },
      },
      BetBatch: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          createdAt: { type: 'string', format: 'date-time' },
          session: { type: 'string', enum: ['MORNING', 'AFTERNOON'] },
          status: { type: 'string', enum: ['PENDING', 'ACCEPTED', 'REJECTED', 'SETTLED'] },
          bets: { type: 'array', items: { $ref: '#/components/schemas/BetItem' } },
          total: { type: 'integer' },
        },
      },
      Device: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          platform: { type: 'string', enum: ['ios', 'android', 'web'] },
          pushToken: { type: 'string' },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
    },
  },
  paths: {
    '/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Register new user',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  email: { type: 'string', format: 'email' },
                  phone: { type: 'string', pattern: '^[0-9]{10,15}' },
                  name: { type: 'string' },
                  password: { type: 'string', minLength: 8 },
                },
                required: ['name', 'password'],
              },
            },
          },
        },
        responses: {
          '201': {
            description: 'User registered successfully',
            content: {
              'application/json': {
                schema: {
                  allOf: [
                    { $ref: '#/components/schemas/ApiSuccess' },
                    {
                      type: 'object',
                      properties: {
                        data: {
                          type: 'object',
                          properties: {
                            user: { $ref: '#/components/schemas/User' },
                            accessToken: { type: 'string' },
                            refreshToken: { type: 'string' },
                          },
                        },
                      },
                    },
                  ],
                },
              },
            },
          },
        },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Login user',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  email: { type: 'string' },
                  phone: { type: 'string' },
                  password: { type: 'string' },
                },
                required: ['password'],
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'Login successful',
            content: {
              'application/json': {
                schema: {
                  allOf: [
                    { $ref: '#/components/schemas/ApiSuccess' },
                    {
                      type: 'object',
                      properties: {
                        data: {
                          type: 'object',
                          properties: {
                            user: { $ref: '#/components/schemas/User' },
                            accessToken: { type: 'string' },
                            refreshToken: { type: 'string' },
                          },
                        },
                      },
                    },
                  ],
                },
              },
            },
          },
        },
      },
    },
    '/auth/refresh': {
      post: {
        tags: ['Auth'],
        summary: 'Refresh access token',
        responses: {
          '200': {
            description: 'Token refreshed',
            content: {
              'application/json': {
                schema: {
                  allOf: [
                    { $ref: '#/components/schemas/ApiSuccess' },
                    {
                      type: 'object',
                      properties: {
                        data: {
                          type: 'object',
                          properties: {
                            accessToken: { type: 'string' },
                            refreshToken: { type: 'string' },
                          },
                        },
                      },
                    },
                  ],
                },
              },
            },
          },
        },
      },
    },
    '/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Logout user',
        responses: {
          '200': {
            description: 'Logged out successfully',
            content: {
              'application/json': {
                schema: {
                  allOf: [
                    { $ref: '#/components/schemas/ApiSuccess' },
                    {
                      type: 'object',
                      properties: {
                        data: { nullable: true },
                      },
                    },
                  ],
                },
              },
            },
          },
        },
      },
    },
    '/users/me': {
      get: {
        tags: ['Users'],
        summary: 'Get current user profile',
        security: [{ bearerAuth: [] }],
        responses: {
          '200': {
            description: 'User profile',
            content: {
              'application/json': {
                schema: {
                  allOf: [
                    { $ref: '#/components/schemas/ApiSuccess' },
                    {
                      type: 'object',
                      properties: {
                        data: {
                          type: 'object',
                          properties: {
                            user: { $ref: '#/components/schemas/User' },
                          },
                        },
                      },
                    },
                  ],
                },
              },
            },
          },
        },
      },
      patch: {
        tags: ['Users'],
        summary: 'Update user profile',
        security: [{ bearerAuth: [] }],
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  password: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'Profile updated',
            content: {
              'application/json': {
                schema: {
                  allOf: [
                    { $ref: '#/components/schemas/ApiSuccess' },
                    {
                      type: 'object',
                      properties: {
                        data: {
                          type: 'object',
                          properties: {
                            user: { $ref: '#/components/schemas/User' },
                          },
                        },
                      },
                    },
                  ],
                },
              },
            },
          },
        },
      },
    },
    '/draws/today': {
      get: {
        tags: ['Draws'],
        summary: 'Get today\'s draws',
        responses: {
          '200': {
            description: 'Today\'s draws',
            content: {
              'application/json': {
                schema: {
                  allOf: [
                    { $ref: '#/components/schemas/ApiSuccess' },
                    {
                      type: 'object',
                      properties: {
                        data: {
                          type: 'array',
                          items: { $ref: '#/components/schemas/Draw' },
                        },
                      },
                    },
                  ],
                },
              },
            },
          },
        },
      },
    },
    '/draws/history': {
      get: {
        tags: ['Draws'],
        summary: 'Get draw history',
        parameters: [
          {
            name: 'before',
            in: 'query',
            schema: { type: 'string', format: 'date' },
          },
          {
            name: 'limit',
            in: 'query',
            schema: { type: 'integer', default: 60 },
          },
        ],
        responses: {
          '200': {
            description: 'Draw history',
            content: {
              'application/json': {
                schema: {
                  allOf: [
                    { $ref: '#/components/schemas/ApiSuccess' },
                    {
                      type: 'object',
                      properties: {
                        data: {
                          type: 'array',
                          items: { $ref: '#/components/schemas/Draw' },
                        },
                      },
                    },
                  ],
                },
              },
            },
          },
        },
      },
    },
    '/bets': {
      post: {
        tags: ['Bets'],
        summary: 'Place bet',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  bets: {
                    type: 'array',
                    items: { $ref: '#/components/schemas/BetItem' },
                  },
                  session: { type: 'string', enum: ['MORNING', 'AFTERNOON'] },
                },
                required: ['bets', 'session'],
              },
            },
          },
        },
        responses: {
          '201': {
            description: 'Bet placed',
            content: {
              'application/json': {
                schema: {
                  allOf: [
                    { $ref: '#/components/schemas/ApiSuccess' },
                    {
                      type: 'object',
                      properties: {
                        data: {
                          type: 'object',
                          properties: {
                            bet: {
                              type: 'object',
                              properties: {
                                id: { type: 'string' },
                                status: { type: 'string' },
                                accepted: { type: 'array', items: { $ref: '#/components/schemas/BetItem' } },
                                rejected: { type: 'array', items: { $ref: '#/components/schemas/BetItem' } },
                                total: { type: 'integer' },
                              },
                            },
                          },
                        },
                      },
                    },
                  ],
                },
              },
            },
          },
        },
      },
      get: {
        tags: ['Bets'],
        summary: 'List user bets',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: 'cursor',
            in: 'query',
            schema: { type: 'string' },
          },
          {
            name: 'limit',
            in: 'query',
            schema: { type: 'integer', default: 20 },
          },
        ],
        responses: {
          '200': {
            description: 'User bets',
            content: {
              'application/json': {
                schema: {
                  allOf: [
                    { $ref: '#/components/schemas/ApiSuccess' },
                    {
                      type: 'object',
                      properties: {
                        data: {
                          type: 'object',
                          properties: {
                            items: {
                              type: 'array',
                              items: { $ref: '#/components/schemas/BetBatch' },
                            },
                            nextCursor: { type: 'string', nullable: true },
                          },
                        },
                      },
                    },
                  ],
                },
              },
            },
          },
        },
      },
    },
    '/bets/{id}': {
      get: {
        tags: ['Bets'],
        summary: 'Get bet details',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            schema: { type: 'string' },
          },
        ],
        responses: {
          '200': {
            description: 'Bet details',
            content: {
              'application/json': {
                schema: {
                  allOf: [
                    { $ref: '#/components/schemas/ApiSuccess' },
                    {
                      type: 'object',
                      properties: {
                        data: {
                          type: 'object',
                          properties: {
                            bet: { $ref: '#/components/schemas/BetBatch' },
                          },
                        },
                      },
                    },
                  ],
                },
              },
            },
          },
        },
      },
    },
    '/devices': {
      post: {
        tags: ['Devices'],
        summary: 'Register device for push notifications',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  platform: { type: 'string', enum: ['ios', 'android', 'web'] },
                  pushToken: { type: 'string' },
                },
                required: ['platform', 'pushToken'],
              },
            },
          },
        },
        responses: {
          '201': {
            description: 'Device registered',
            content: {
              'application/json': {
                schema: {
                  allOf: [
                    { $ref: '#/components/schemas/ApiSuccess' },
                    {
                      type: 'object',
                      properties: {
                        data: {
                          type: 'object',
                          properties: {
                            device: { $ref: '#/components/schemas/Device' },
                          },
                        },
                      },
                    },
                  ],
                },
              },
            },
          },
        },
      },
    },
    '/admin/draws/correct': {
      post: {
        tags: ['Admin'],
        summary: 'Correct draw results',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  date: { type: 'string', format: 'date' },
                  session: { type: 'string', enum: ['MORNING', 'AFTERNOON'] },
                  twoD: { type: 'string', pattern: '^[0-9]{2}' },
                  threeD: { type: 'string', pattern: '^[0-9]{3}' },
                  note: { type: 'string' },
                },
                required: ['date', 'session'],
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'Draw corrected',
            content: {
              'application/json': {
                schema: {
                  allOf: [
                    { $ref: '#/components/schemas/ApiSuccess' },
                    {
                      type: 'object',
                      properties: {
                        data: { $ref: '#/components/schemas/Draw' },
                      },
                    },
                  ],
                },
              },
            },
          },
        },
      },
    },
  },
};

const outputPath = path.join(__dirname, '..', 'swagger.json');
fs.writeFileSync(outputPath, JSON.stringify(swaggerDoc, null, 2));
console.log('✅ Swagger JSON generated at', outputPath);
