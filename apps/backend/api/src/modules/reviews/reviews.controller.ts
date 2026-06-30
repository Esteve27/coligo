import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import {
  AuthenticatedUser,
  JwtAuthGuard,
} from '../auth/guards/jwt-auth.guard';
import { CreateReviewDto } from './dto/create-review.dto';
import { ReviewsService } from './reviews.service';

@Controller('reviews')
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateReviewDto) {
    return this.reviewsService.create(dto, user);
  }

  @Get('me/given')
  @UseGuards(JwtAuthGuard)
  findGivenByMe(@CurrentUser() user: AuthenticatedUser) {
    return this.reviewsService.findGivenByMe(user);
  }

  @Get()
  findAll() {
    return this.reviewsService.findAll();
  }

  @Get('users/:userId')
  findForUser(@Param('userId') userId: string) {
    return this.reviewsService.findForUser(userId);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.reviewsService.findOne(id);
  }
}