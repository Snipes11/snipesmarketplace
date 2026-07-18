import connectDB from '../../../lib/db';
import Battle from '../../../models/Battle';
import GameCharacter from '../../../models/GameCharacter';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  await connectDB();

  try {
    const { battleId, walletAddress } = req.body;

    if (!battleId || !walletAddress) {
      return res.status(400).json({ error: 'Battle ID and wallet address required' });
    }

    // Get battle
    const battle = await Battle.findOne({ battleId });
    if (!battle) {
      return res.status(404).json({ error: 'Battle not found' });
    }

    // Check if battle is pending or active
    if (battle.status !== 'pending' && battle.status !== 'active') {
      return res.status(400).json({ error: 'Battle is not active' });
    }

    // Verify wallet owns one of the participants
    const participant = battle.participants.find(p => p.ownerAddress === walletAddress);
    if (!participant) {
      return res.status(403).json({ error: 'Not authorized to control this battle' });
    }

    // Start battle if pending
    if (battle.status === 'pending') {
      battle.status = 'active';
      battle.startedAt = new Date();
      
      battle.addBattleAction({
        action: 'battle_start',
        actor: 'SYSTEM',
        target: 'ALL',
        damage: 0,
        effect: 'Battle has begun!'
      });
    }

    // Execute one round of combat
    const roundExecuted = battle.executeRound();
    
    if (!roundExecuted) {
      return res.status(400).json({ error: 'Cannot execute round' });
    }

    // If battle is completed, calculate rewards
    if (battle.status === 'completed') {
      battle.calculateRewards();
      
      // Update character stats
      for (const participant of battle.participants) {
        if (participant.ownerAddress !== 'AI' && participant.ownerAddress !== 'PVE_SYSTEM') {
          const character = await GameCharacter.findOne({ characterId: participant.characterId });
          if (character) {
            // Update battle stats
            if (participant.isWinner) {
              character.battleStats.wins++;
            } else {
              character.battleStats.losses++;
            }
            character.battleStats.totalBattles++;
            character.battleStats.totalDamageDealt += participant.damageDealt;
            character.battleStats.totalDamageTaken += participant.damageTaken;
            character.battleStats.winRate = (character.battleStats.wins / character.battleStats.totalBattles) * 100;
            
            // Award experience and tokens
            if (participant.rewards.experience > 0) {
              character.gainExperience(participant.rewards.experience);
            }
            
            // Add reward items to inventory
            participant.rewards.items.forEach(item => {
              character.addItem(item);
            });
            
            // Update health
            character.stats.health = Math.max(1, participant.finalHealth);
            
            // Battle is over
            character.isInBattle = false;
            character.currentBattleId = null;
            character.lastBattleAt = new Date();
            
            await character.save();
          }
        }
      }
    }

    await battle.save();

    // Return battle state
    res.status(200).json({
      success: true,
      battle: {
        id: battle.battleId,
        status: battle.status,
        currentRound: battle.currentRound,
        participants: battle.participants,
        battleLog: battle.battleLog,
        winner: battle.winner,
        duration: battle.duration,
        completed: battle.status === 'completed'
      },
      message: battle.status === 'completed' ? 'Battle completed!' : `Round ${battle.currentRound} executed`
    });

  } catch (error) {
    console.error('Error executing battle:', error);
    res.status(500).json({ 
      error: 'Failed to execute battle',
      details: error.message 
    });
  }
}