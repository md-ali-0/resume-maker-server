import prisma from "@config/db";
import logger from "@config/winston";
import { PostStatus } from "@prisma/client";
import emailService from "@services/email.service";
import { Worker } from "bullmq";
import { connection, emailQueue, imageProcessingQueue, postPublishingQueue } from "./queue"; // Import new queue

// Define job types
export enum JobType {
  SEND_EMAIL = "sendEmail",
  PROCESS_IMAGE = "processImage",
  PUBLISH_POST = "publishPost", // New job type
  // Add more job types here
}

// Worker for sending emails
export const emailWorker = new Worker(
  emailQueue.name,
  async (job) => {
    logger.info(`Processing email job ${job.id}: ${job.data.to}`)
    
    try {
      const { type, ...emailData } = job.data
      
      let success = false
      
      switch (type) {
        case 'welcome':
          success = await emailService.sendWelcomeEmail(
            emailData.to, 
            emailData.userName, 
            emailData.userRole
          )
          break
        case 'login-notification':
          success = await emailService.sendLoginNotification(
            emailData.to, 
            emailData.userName, 
            emailData.loginData
          )
          break
        case 'post-approved':
          success = await emailService.sendPostApprovedEmail(
            emailData.to, 
            emailData.authorName, 
            emailData.postData
          )
          break
        case 'post-rejected':
          success = await emailService.sendPostRejectedEmail(
            emailData.to, 
            emailData.authorName, 
            emailData.postData, 
            emailData.feedback
          )
          break
        case 'password-reset':
          success = await emailService.sendPasswordResetEmail(
            emailData.to, 
            emailData.userName, 
            emailData.resetToken
          )
          break
        case 'comment-notification':
          success = await emailService.sendCommentNotification(
            emailData.to, 
            emailData.authorName, 
            emailData.commentData
          )
          break
        default:
          // Generic email sending
          success = await emailService.sendEmail(emailData)
      }
      
      if (success) {
        logger.info(`Email sent successfully to ${emailData.to}`)
      } else {
        logger.error(`Failed to send email to ${emailData.to}`)
        throw new Error('Email sending failed')
      }
    } catch (error) {
      logger.error(`Error processing email job ${job.id}:`, error)
      throw error
    }
  },
  { connection },
)

// Worker for image processing
export const imageProcessingWorker = new Worker(
  imageProcessingQueue.name,
  async (job) => {
    logger.info(`Processing image job ${job.id}: ${job.data.imageUrl}`)
    // Simulate image processing (e.g., resizing, watermarking)
    await new Promise((resolve) => setTimeout(resolve, 2000))
    logger.info(`Image processed for ${job.data.imageUrl}`)
  },
  { connection },
)

// Worker for publishing posts
export const postPublishingWorker = new Worker(
  postPublishingQueue.name,
  async (job) => {
    const { postId } = job.data
    logger.info(`Processing post publishing job ${job.id} for postId: ${postId}`)

    try {
      const post = await prisma.post.findUnique({
        where: { id: postId },
      })

      if (!post) {
        logger.warn(`Post with ID ${postId} not found for publishing.`)
        return
      }

      if (post.status === PostStatus.SCHEDULED && post.publishedAt && post.publishedAt <= new Date()) {
        await prisma.post.update({
          where: { id: postId },
          data: {
            status: PostStatus.PUBLISHED,
            publishedAt: new Date(), // Set publishedAt to now if it was scheduled
          },
        })
        logger.info(`Post ${postId} successfully published.`)
      } else {
        logger.info(`Post ${postId} is not in scheduled status or publishedAt is in the future. Skipping publishing.`)
      }
    } catch (error) {
      logger.error(`Failed to publish post ${postId}:`, error)
      throw error // Re-throw to mark job as failed
    }
  },
  { connection },
)

// Add more workers for different job types

emailWorker.on("completed", (job) => {
  logger.info(`Email job ${job.id} completed.`)
})

emailWorker.on("failed", (job, err) => {
  logger.error(`Email job ${job?.id} failed with error: ${err.message}`)
})

imageProcessingWorker.on("completed", (job) => {
  logger.info(`Image processing job ${job.id} completed.`)
})

imageProcessingWorker.on("failed", (job, err) => {
  logger.error(`Image processing job ${job?.id} failed with error: ${err.message}`)
})

postPublishingWorker.on("completed", (job) => {
  logger.info(`Post publishing job ${job.id} completed.`)
})

postPublishingWorker.on("failed", (job, err) => {
  logger.error(`Post publishing job ${job?.id} failed with error: ${err.message}`)
})

logger.info("BullMQ workers initialized.")
