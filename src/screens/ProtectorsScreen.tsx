import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  FlatList,
  TouchableOpacity,
  Alert,
  TextInput,
  Modal,
  Switch,
} from 'react-native';
import { useUserProfile } from '../hooks/useUserProfile';
import { useProtectorInvitations } from '../hooks/useProtectorInvitations';
import { ProtectorRef } from '../types';

interface ProtectorsScreenProps {
  navigation: any;
}

export default function ProtectorsScreen({ navigation }: ProtectorsScreenProps) {
  const { userProfile, addProtector, removeProtector } = useUserProfile();
  const { invitations, createInvitation, cancelInvitation } = useProtectorInvitations();
  const [refreshing, setRefreshing] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newProtector, setNewProtector] = useState({
    name: '',
    email: '',
    phone: '',
    relationship: '',
    isEmergencyContact: false,
    permissions: {
      canViewLocation: true,
      canReceiveAlerts: false,
      canAccessWalkHistory: false,
    },
  });

  const handleAddProtectorPress = () => {
    setShowAddModal(true);
  };

  const handleSubmitProtector = async () => {
    if (!newProtector.name.trim() || !newProtector.email.trim()) {
      Alert.alert('Error', 'Please fill in at least name and email');
      return;
    }

    // Check if email already exists
    if (userProfile?.protectors.some(p => p.email === newProtector.email.trim())) {
      Alert.alert('Error', 'This email is already added as a protector');
      return;
    }

    try {
      const protectorData: ProtectorRef = {
        name: newProtector.name.trim(),
        email: newProtector.email.trim(),
        phone: newProtector.phone.trim(),
        relationship: newProtector.relationship.trim(),
        isEmergencyContact: newProtector.isEmergencyContact,
        permissions: {
          canViewLocation: newProtector.permissions.canViewLocation,
          canReceiveAlerts: newProtector.isEmergencyContact || newProtector.permissions.canReceiveAlerts,
          canAccessWalkHistory: newProtector.permissions.canAccessWalkHistory,
        },
      };

      await addProtector(protectorData);

      // Reset form and close modal
      setNewProtector({
        name: '',
        email: '',
        phone: '',
        relationship: '',
        isEmergencyContact: false,
        permissions: {
          canViewLocation: true,
          canReceiveAlerts: false,
          canAccessWalkHistory: false,
        },
      });
      setShowAddModal(false);

      Alert.alert('Success', 'Protector added successfully');
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to add protector');
    }
  };

  const handleRemoveProtector = (protector: ProtectorRef) => {
    Alert.alert(
      'Remove Protector',
      `Remove ${protector.name} as a trusted contact?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              await removeProtector(protector.email);
              Alert.alert('Success', 'Protector removed successfully');
            } catch (error: any) {
              Alert.alert('Error', error.message || 'Failed to remove protector');
            }
          },
        },
      ]
    );
  };

  const handleGenerateInviteCode = async () => {
    Alert.prompt(
      'Generate Invitation Code',
      'Enter the email address of the person you want to invite:',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Generate',
          onPress: async (email) => {
            if (!email?.trim()) {
              Alert.alert('Error', 'Please enter an email address');
              return;
            }

            try {
              const inviteCode = await createInvitation(email.trim(), {
                canViewLocation: true,
                canReceiveAlerts: true,
                isEmergencyContact: false,
              });

              Alert.alert(
                'Invitation Code Generated!',
                `Share this code with ${email}:\n\n${inviteCode}\n\nThey can use this code to accept your invitation in the app.`,
                [
                  { text: 'Copy Code', onPress: () => {
                    // In a real app, you'd use Clipboard.setString(inviteCode)
                    Alert.alert('Code Copied', inviteCode);
                  }},
                  { text: 'OK' }
                ]
              );
            } catch (error: any) {
              Alert.alert('Error', error.message || 'Failed to generate invitation code');
            }
          }
        }
      ],
      'plain-text'
    );
  };

  const renderInvitation = ({ item }: { item: any }) => (
    <View style={styles.invitationCard}>
      <View style={styles.invitationInfo}>
        <Text style={styles.invitationEmail}>{item.invitedEmail}</Text>
        <Text style={styles.invitationCode}>Code: {item.inviteCode}</Text>
        <Text style={styles.invitationStatus}>
          Status: {item.status} • Expires: {item.expiresAt?.toDate?.()?.toLocaleDateString() || 'Unknown'}
        </Text>
      </View>
      <TouchableOpacity
        style={styles.cancelInviteButton}
        onPress={() => {
          Alert.alert(
            'Cancel Invitation',
            `Cancel invitation to ${item.invitedEmail}?`,
            [
              { text: 'Keep', style: 'cancel' },
              {
                text: 'Cancel',
                style: 'destructive',
                onPress: async () => {
                  try {
                    await cancelInvitation(item.id);
                    Alert.alert('Success', 'Invitation cancelled');
                  } catch (error: any) {
                    Alert.alert('Error', error.message || 'Failed to cancel invitation');
                  }
                },
              },
            ]
          );
        }}
      >
        <Text style={styles.cancelInviteButtonText}>Cancel</Text>
      </TouchableOpacity>
    </View>
  );

  const renderProtector = ({ item }: { item: ProtectorRef }) => (
    <View style={styles.protectorCard}>
      <View style={styles.protectorInfo}>
        <Text style={styles.protectorName}>{item.name}</Text>
        <Text style={styles.protectorEmail}>{item.email}</Text>
        <Text style={styles.protectorPhone}>{item.phone}</Text>
        <Text style={styles.protectorRelationship}>{item.relationship}</Text>
        {item.isEmergencyContact && (
          <Text style={styles.emergencyBadge}>Emergency Contact</Text>
        )}
      </View>
      <TouchableOpacity
        style={styles.removeButton}
        onPress={() => handleRemoveProtector(item)}
      >
        <Text style={styles.removeButtonText}>Remove</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Trusted Contacts</Text>
        <Text style={styles.subtitle}>Manage who can access your location and receive alerts</Text>
      </View>

      <View style={styles.content}>
        <View style={styles.actionButtons}>
          <TouchableOpacity style={styles.addButton} onPress={handleAddProtectorPress}>
            <Text style={styles.addButtonText}>+ Add Protector</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.inviteButton} onPress={handleGenerateInviteCode}>
            <Text style={styles.inviteButtonText}>📱 Send Invite Code</Text>
          </TouchableOpacity>
        </View>

        {userProfile?.protectors.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyStateText}>No trusted contacts yet</Text>
            <Text style={styles.emptyStateSubtext}>
              Add family members or friends who can help keep you safe during walks
            </Text>
          </View>
        ) : (
          <FlatList
            data={userProfile?.protectors || []}
            renderItem={renderProtector}
            keyExtractor={(item) => item.email}
            refreshing={refreshing}
            onRefresh={() => setRefreshing(true)}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.listContainer}
          />
        )}

        {/* Pending Invitations Section */}
        {invitations.length > 0 && (
          <View style={styles.invitationsSection}>
            <Text style={styles.sectionTitle}>Pending Invitations</Text>
            <FlatList
              data={invitations}
              renderItem={renderInvitation}
              keyExtractor={(item) => item.id}
              scrollEnabled={false}
              contentContainerStyle={styles.invitationsList}
            />
          </View>
        )}
      </View>

      {/* Add Protector Modal */}
      <Modal
        visible={showAddModal}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowAddModal(false)}
      >
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <TouchableOpacity onPress={() => setShowAddModal(false)}>
              <Text style={styles.cancelButton}>Cancel</Text>
            </TouchableOpacity>
            <Text style={styles.modalTitle}>Add Protector</Text>
            <TouchableOpacity onPress={handleSubmitProtector}>
              <Text style={styles.saveButton}>Save</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.modalContent}>
            <TextInput
              style={styles.input}
              placeholder="Full Name"
              value={newProtector.name}
              onChangeText={(text) => setNewProtector(prev => ({ ...prev, name: text }))}
              autoCapitalize="words"
              autoCorrect={false}
            />

            <TextInput
              style={styles.input}
              placeholder="Email Address"
              value={newProtector.email}
              onChangeText={(text) => setNewProtector(prev => ({ ...prev, email: text }))}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />

            <TextInput
              style={styles.input}
              placeholder="Phone Number (optional)"
              value={newProtector.phone}
              onChangeText={(text) => setNewProtector(prev => ({ ...prev, phone: text }))}
              keyboardType="phone-pad"
              autoCapitalize="none"
              autoCorrect={false}
            />

            <TextInput
              style={styles.input}
              placeholder="Relationship (optional)"
              value={newProtector.relationship}
              onChangeText={(text) => setNewProtector(prev => ({ ...prev, relationship: text }))}
              autoCapitalize="words"
              autoCorrect={false}
            />

            <View style={styles.permissionSection}>
              <Text style={styles.sectionTitle}>Permissions</Text>

              <View style={styles.permissionRow}>
                <Text style={styles.permissionLabel}>Can view your location during walks</Text>
                <Switch
                  value={newProtector.permissions.canViewLocation}
                  onValueChange={(value) =>
                    setNewProtector(prev => ({
                      ...prev,
                      permissions: { ...prev.permissions, canViewLocation: value }
                    }))
                  }
                />
              </View>

              <View style={styles.permissionRow}>
                <Text style={styles.permissionLabel}>Can receive emergency alerts</Text>
                <Switch
                  value={newProtector.permissions.canReceiveAlerts}
                  onValueChange={(value) =>
                    setNewProtector(prev => ({
                      ...prev,
                      permissions: { ...prev.permissions, canReceiveAlerts: value }
                    }))
                  }
                />
              </View>

              <View style={styles.permissionRow}>
                <Text style={styles.permissionLabel}>Emergency Contact</Text>
                <Switch
                  value={newProtector.isEmergencyContact}
                  onValueChange={(value) =>
                    setNewProtector(prev => ({ ...prev, isEmergencyContact: value }))
                  }
                />
              </View>
            </View>
          </View>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    backgroundColor: '#007AFF',
    padding: 20,
    paddingTop: 50,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
  },
  subtitle: {
    fontSize: 16,
    color: '#fff',
    opacity: 0.9,
    marginTop: 5,
  },
  content: {
    flex: 1,
    padding: 20,
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
  },
  addButton: {
    flex: 1,
    backgroundColor: '#007AFF',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
  },
  inviteButton: {
    flex: 1,
    backgroundColor: '#34C759',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
  },
  inviteButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  addButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  emptyStateText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#666',
    marginBottom: 10,
  },
  emptyStateSubtext: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
    lineHeight: 20,
  },
  listContainer: {
    paddingBottom: 20,
  },
  protectorCard: {
    backgroundColor: '#fff',
    padding: 20,
    borderRadius: 10,
    marginBottom: 15,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  protectorInfo: {
    flex: 1,
  },
  protectorName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 5,
  },
  protectorEmail: {
    fontSize: 14,
    color: '#666',
    marginBottom: 2,
  },
  protectorPhone: {
    fontSize: 14,
    color: '#666',
    marginBottom: 2,
  },
  protectorRelationship: {
    fontSize: 14,
    color: '#666',
    marginBottom: 5,
  },
  emergencyBadge: {
    backgroundColor: '#FF3B30',
    color: '#fff',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
    fontSize: 12,
    fontWeight: '600',
    alignSelf: 'flex-start',
  },
  removeButton: {
    backgroundColor: '#FF3B30',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 6,
  },
  removeButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  // Invitation styles
  invitationsSection: {
    marginTop: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 10,
  },
  invitationsList: {
    paddingBottom: 20,
  },
  invitationCard: {
    backgroundColor: '#fff',
    padding: 15,
    borderRadius: 10,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  invitationInfo: {
    flex: 1,
  },
  invitationEmail: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 5,
  },
  invitationCode: {
    fontSize: 14,
    color: '#007AFF',
    fontFamily: 'monospace',
    marginBottom: 2,
  },
  invitationStatus: {
    fontSize: 12,
    color: '#666',
  },
  cancelInviteButton: {
    backgroundColor: '#FF9500',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  cancelInviteButtonText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  // Modal styles
  modalContainer: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#007AFF',
    padding: 20,
    paddingTop: 50,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
  },
  cancelButton: {
    color: '#fff',
    fontSize: 16,
  },
  saveButton: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  modalContent: {
    flex: 1,
    padding: 20,
  },
  permissionSection: {
    marginTop: 20,
    backgroundColor: '#fff',
    padding: 15,
    borderRadius: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 15,
  },
  permissionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  permissionLabel: {
    flex: 1,
    fontSize: 14,
    color: '#333',
    marginRight: 10,
  },
});
