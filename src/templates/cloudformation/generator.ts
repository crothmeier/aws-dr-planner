import { DRStrategy, ApplicationType } from '../../types';

export function generateCloudFormationTemplate(
  strategy: DRStrategy,
  appType: ApplicationType,
  primaryRegion: string,
  drRegion: string
): string {
  const header = `AWSTemplateFormatVersion: '2010-09-09'
Description: >
  AWS Disaster Recovery Stack
  Strategy: ${strategy.toUpperCase().replace(/_/g, ' ')}
  Application: ${appType}
  Primary Region: ${primaryRegion}
  DR Region: ${drRegion}
  Generated: ${new Date().toISOString()}

Parameters:
  Environment:
    Type: String
    Default: production
    Description: Environment name

  ProjectName:
    Type: String
    Default: myapp
    Description: Project name for resource naming

  VpcCIDR:
    Type: String
    Default: 10.0.0.0/16
    Description: CIDR block for VPC

`;

  const resources = generateCloudFormationResources(strategy);
  const outputs = generateCloudFormationOutputs(strategy);

  return header + '\nResources:\n' + resources + '\n\nOutputs:\n' + outputs;
}

function generateCloudFormationResources(strategy: DRStrategy): string {
  switch (strategy) {
    case DRStrategy.BACKUP_RESTORE:
      return `  # VPC Configuration
  VPC:
    Type: AWS::EC2::VPC
    Properties:
      CidrBlock: !Ref VpcCIDR
      EnableDnsHostnames: true
      EnableDnsSupport: true
      Tags:
        - Key: Name
          Value: !Sub '\${ProjectName}-vpc'
        - Key: Strategy
          Value: backup-restore

  # S3 Bucket for Backups
  BackupBucket:
    Type: AWS::S3::Bucket
    Properties:
      BucketName: !Sub '\${ProjectName}-backups-\${AWS::Region}'
      BucketEncryption:
        ServerSideEncryptionConfiguration:
          - ServerSideEncryptionByDefault:
              SSEAlgorithm: AES256
      VersioningConfiguration:
        Status: Enabled
      LifecycleConfiguration:
        Rules:
          - Id: DeleteOldBackups
            Status: Enabled
            ExpirationInDays: 35
            NoncurrentVersionExpirationInDays: 35

  # RDS Subnet Group
  DBSubnetGroup:
    Type: AWS::RDS::DBSubnetGroup
    Properties:
      DBSubnetGroupDescription: Subnet group for RDS
      SubnetIds:
        - !Ref PrivateSubnet1
        - !Ref PrivateSubnet2

  # RDS Instance with Automated Backups
  Database:
    Type: AWS::RDS::DBInstance
    Properties:
      DBInstanceIdentifier: !Sub '\${ProjectName}-db'
      Engine: mysql
      EngineVersion: '8.0'
      DBInstanceClass: db.m5.large
      AllocatedStorage: 100
      StorageType: gp3
      StorageEncrypted: true
      MasterUsername: admin
      MasterUserPassword: !Sub '{{resolve:secretsmanager:\${DBPasswordSecret}:SecretString:password}}'
      DBSubnetGroupName: !Ref DBSubnetGroup
      VPCSecurityGroups:
        - !Ref DBSecurityGroup
      BackupRetentionPeriod: 35
      PreferredBackupWindow: '03:00-04:00'
      PreferredMaintenanceWindow: 'mon:04:00-mon:05:00'
      MultiAZ: true
      CopyTagsToSnapshot: true

  # Database Password Secret
  DBPasswordSecret:
    Type: AWS::SecretsManager::Secret
    Properties:
      Name: !Sub '\${ProjectName}-db-password'
      Description: RDS database password
      GenerateSecretString:
        PasswordLength: 32
        ExcludeCharacters: '"@/\\'

  # AWS Backup Vault
  BackupVault:
    Type: AWS::Backup::BackupVault
    Properties:
      BackupVaultName: !Sub '\${ProjectName}-vault'

  # Backup Plan
  BackupPlan:
    Type: AWS::Backup::BackupPlan
    Properties:
      BackupPlan:
        BackupPlanName: !Sub '\${ProjectName}-daily-backup'
        BackupPlanRule:
          - RuleName: DailyBackup
            TargetBackupVault: !Ref BackupVault
            ScheduleExpression: 'cron(0 2 * * ? *)'
            StartWindowMinutes: 60
            CompletionWindowMinutes: 120
            Lifecycle:
              DeleteAfterDays: 35

  # Data Lifecycle Manager Role
  DLMRole:
    Type: AWS::IAM::Role
    Properties:
      AssumeRolePolicyDocument:
        Version: '2012-10-17'
        Statement:
          - Effect: Allow
            Principal:
              Service: dlm.amazonaws.com
            Action: sts:AssumeRole
      ManagedPolicyArns:
        - arn:aws:iam::aws:policy/service-role/AWSDataLifecycleManagerServiceRole

  # EBS Snapshot Lifecycle Policy
  SnapshotLifecyclePolicy:
    Type: AWS::DLM::LifecyclePolicy
    Properties:
      Description: Daily EBS snapshots with cross-region copy
      State: ENABLED
      ExecutionRoleArn: !GetAtt DLMRole.Arn
      PolicyDetails:
        ResourceTypes:
          - VOLUME
        TargetTags:
          - Key: Backup
            Value: 'true'
        Schedules:
          - Name: DailySnapshots
            CreateRule:
              Interval: 24
              IntervalUnit: HOURS
              Times:
                - '03:00'
            RetainRule:
              Count: 14
            CopyTags: true
`;

    case DRStrategy.PILOT_LIGHT:
      return `  # Primary Database
  PrimaryDatabase:
    Type: AWS::RDS::DBInstance
    Properties:
      DBInstanceIdentifier: !Sub '\${ProjectName}-db-primary'
      Engine: mysql
      EngineVersion: '8.0'
      DBInstanceClass: db.m5.large
      AllocatedStorage: 100
      StorageEncrypted: true
      MultiAZ: true
      BackupRetentionPeriod: 7

  # Read Replica in DR Region (created via CLI/separate stack)
  # Note: Cross-region read replicas must be created in the DR region stack

  # Launch Template for DR instances
  DRLaunchTemplate:
    Type: AWS::EC2::LaunchTemplate
    Properties:
      LaunchTemplateName: !Sub '\${ProjectName}-dr-template'
      LaunchTemplateData:
        ImageId: !Ref LatestAMI
        InstanceType: t3.large
        IamInstanceProfile:
          Arn: !GetAtt InstanceProfile.Arn
        SecurityGroupIds:
          - !Ref AppSecurityGroup
        UserData:
          Fn::Base64: !Sub |
            #!/bin/bash
            echo "Pilot Light Instance Starting..."

  # Auto Scaling Group (min=0 for pilot light)
  AutoScalingGroup:
    Type: AWS::AutoScaling::AutoScalingGroup
    Properties:
      AutoScalingGroupName: !Sub '\${ProjectName}-asg-dr'
      LaunchTemplate:
        LaunchTemplateId: !Ref DRLaunchTemplate
        Version: !GetAtt DRLaunchTemplate.LatestVersionNumber
      MinSize: 0
      MaxSize: 10
      DesiredCapacity: 0
      VPCZoneIdentifier:
        - !Ref PrivateSubnet1
        - !Ref PrivateSubnet2
      TargetGroupARNs:
        - !Ref TargetGroup
      HealthCheckType: ELB
      HealthCheckGracePeriod: 300

  # Application Load Balancer
  ApplicationLoadBalancer:
    Type: AWS::ElasticLoadBalancingV2::LoadBalancer
    Properties:
      Name: !Sub '\${ProjectName}-alb-dr'
      Type: application
      Scheme: internet-facing
      IpAddressType: ipv4
      Subnets:
        - !Ref PublicSubnet1
        - !Ref PublicSubnet2
      SecurityGroups:
        - !Ref ALBSecurityGroup

  # Route53 Health Check
  HealthCheck:
    Type: AWS::Route53::HealthCheck
    Properties:
      HealthCheckConfig:
        Type: HTTP
        ResourcePath: /health
        FullyQualifiedDomainName: !GetAtt ApplicationLoadBalancer.DNSName
        Port: 80
        RequestInterval: 30
        FailureThreshold: 3
      HealthCheckTags:
        - Key: Name
          Value: !Sub '\${ProjectName}-primary-health'
`;

    case DRStrategy.WARM_STANDBY:
      return `  # Auto Scaling Group running at 50% capacity
  AutoScalingGroup:
    Type: AWS::AutoScaling::AutoScalingGroup
    Properties:
      AutoScalingGroupName: !Sub '\${ProjectName}-asg-dr'
      LaunchTemplate:
        LaunchTemplateId: !Ref LaunchTemplate
        Version: !GetAtt LaunchTemplate.LatestVersionNumber
      MinSize: 3
      MaxSize: 10
      DesiredCapacity: 5  # 50% of production
      VPCZoneIdentifier:
        - !Ref PrivateSubnet1
        - !Ref PrivateSubnet2
      TargetGroupARNs:
        - !Ref TargetGroup
      HealthCheckType: ELB
      HealthCheckGracePeriod: 300

  # Scaling Policy to reach 100%
  ScaleToFullPolicy:
    Type: AWS::AutoScaling::ScalingPolicy
    Properties:
      AutoScalingGroupName: !Ref AutoScalingGroup
      PolicyType: TargetTrackingScaling
      TargetTrackingConfiguration:
        PredefinedMetricSpecification:
          PredefinedMetricType: ASGAverageCPUUtilization
        TargetValue: 70.0

  # CloudWatch Alarm for failover trigger
  FailoverAlarm:
    Type: AWS::CloudWatch::Alarm
    Properties:
      AlarmName: !Sub '\${ProjectName}-failover-trigger'
      AlarmDescription: Trigger DR scaling during failover
      MetricName: RequestCountPerTarget
      Namespace: AWS/ApplicationELB
      Statistic: Sum
      Period: 60
      EvaluationPeriods: 1
      Threshold: 1000
      ComparisonOperator: GreaterThanThreshold
      AlarmActions:
        - !Ref ScaleToFullPolicy
`;

    case DRStrategy.MULTI_SITE:
      return `  # Global Accelerator
  GlobalAccelerator:
    Type: AWS::GlobalAccelerator::Accelerator
    Properties:
      Name: !Sub '\${ProjectName}-accelerator'
      IpAddressType: IPV4
      Enabled: true

  # Global Accelerator Listener
  Listener:
    Type: AWS::GlobalAccelerator::Listener
    Properties:
      AcceleratorArn: !Ref GlobalAccelerator
      Protocol: TCP
      PortRanges:
        - FromPort: 80
          ToPort: 80
        - FromPort: 443
          ToPort: 443

  # Endpoint Group for this region
  EndpointGroup:
    Type: AWS::GlobalAccelerator::EndpointGroup
    Properties:
      ListenerArn: !Ref Listener
      EndpointGroupRegion: !Ref AWS::Region
      TrafficDialPercentage: 100
      EndpointConfigurations:
        - EndpointId: !Ref ApplicationLoadBalancer
          Weight: 100

  # DynamoDB Global Table
  SessionTable:
    Type: AWS::DynamoDB::GlobalTable
    Properties:
      TableName: !Sub '\${ProjectName}-sessions'
      AttributeDefinitions:
        - AttributeName: SessionId
          AttributeType: S
      KeySchema:
        - AttributeName: SessionId
          KeyType: HASH
      BillingMode: PAY_PER_REQUEST
      StreamSpecification:
        StreamViewType: NEW_AND_OLD_IMAGES
      Replicas:
        - Region: !Ref AWS::Region
          Tags:
            - Key: Name
              Value: !Sub '\${ProjectName}-sessions-\${AWS::Region}'
        # Add additional regions as needed

  # Auto Scaling at 100% capacity
  AutoScalingGroup:
    Type: AWS::AutoScaling::AutoScalingGroup
    Properties:
      AutoScalingGroupName: !Sub '\${ProjectName}-asg'
      MinSize: 5
      MaxSize: 20
      DesiredCapacity: 10  # Full production capacity
      VPCZoneIdentifier:
        - !Ref PrivateSubnet1
        - !Ref PrivateSubnet2
      TargetGroupARNs:
        - !Ref TargetGroup
`;

    default:
      return '  # Unknown strategy\n';
  }
}

function generateCloudFormationOutputs(strategy: DRStrategy): string {
  return `  VPCId:
    Description: VPC ID
    Value: !Ref VPC
    Export:
      Name: !Sub '\${AWS::StackName}-VPC'

  LoadBalancerDNS:
    Description: Application Load Balancer DNS name
    Value: !GetAtt ApplicationLoadBalancer.DNSName

  DatabaseEndpoint:
    Description: Database endpoint
    Value: !GetAtt Database.Endpoint.Address
    Export:
      Name: !Sub '\${AWS::StackName}-DBEndpoint'
`;
}
