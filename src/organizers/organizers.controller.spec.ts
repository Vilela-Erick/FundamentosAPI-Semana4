import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Test, TestingModule } from '@nestjs/testing';
import { OrganizersController } from './organizers.controller.js';
import { OrganizersService } from './organizers.service.js';

describe('OrganizersController', () => {
  let controller: OrganizersController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [OrganizersController],
      providers: [
        {
          provide: OrganizersService,
          useValue: {
            create: vi.fn(),
            findAll: vi.fn(),
            findOne: vi.fn(),
            update: vi.fn(),
            remove: vi.fn(),
          },
        },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<OrganizersController>(OrganizersController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
