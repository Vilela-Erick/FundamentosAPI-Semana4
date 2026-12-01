import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { Test, TestingModule } from '@nestjs/testing';
import { AttendeesController } from './attendees.controller.js';
import { AttendeesService } from './attendees.service.js';

describe('AttendeesController', () => {
  let controller: AttendeesController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AttendeesController],
      providers: [
        {
          provide: AttendeesService,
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

    controller = module.get<AttendeesController>(AttendeesController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
