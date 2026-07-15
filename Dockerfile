FROM node:22-slim

WORKDIR /app

# Copy dependency files
COPY package.json package-lock.json ./

# Install dependencies
RUN npm ci

# Copy the rest of the application
COPY . .

# Generate Prisma Client if required
RUN npx prisma generate || true

# Set environment variables for build
ENV NODE_ENV=production

# Build the Next.js application
RUN npm run build

# Expose port
EXPOSE 8080

# Start command: run Next.js on PORT
CMD ["sh", "-c", "npx next start -p ${PORT:-8080}"]
