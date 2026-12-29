import { NextApiRequest, NextApiResponse } from 'next';
import jwt from 'jsonwebtoken';
import { JWT_SECRET } from '../../../lib/clave-jwt';
import prisma from '../../../lib/prisma';

interface DecodedToken {
  username: string;
  isAdmin: boolean;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  try {
    // Verify JWT token
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'No authorization token' });
    }

    const token = authHeader.substring(7);
    const decoded = jwt.verify(token, JWT_SECRET) as DecodedToken;

    // Only admin can publish news
    if (!decoded.isAdmin) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const { newsId } = req.body;

    if (!newsId) {
      return res.status(400).json({ message: 'News ID is required' });
    }

    console.log(`📰 Publishing news: ${newsId}`);

    // Get news from database
    const news = await prisma.news.findUnique({
      where: { id: newsId },
    });

    if (!news) {
      return res.status(404).json({ message: 'News not found' });
    }

    console.log(`✓ News found: ${news.title}`);

    // Update news status to published
    console.log(`✅ Publishing news...`);
    const published = await prisma.news.update({
      where: { id: newsId },
      data: {
        status: 'published',
        publishedAt: new Date(),
      },
    });

    console.log(`✓ News published`);

    return res.status(200).json({
      message: 'News published successfully',
      news: {
        id: published.id,
        title: published.title,
        slug: published.slug,
      },
    });
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      return res.status(401).json({ message: 'Invalid token' });
    }

    console.error('Publish error:', error);
    return res.status(500).json({
      message: 'Error publishing news',
      error: process.env.NODE_ENV === 'development' ? String(error) : undefined,
    });
  }
}
